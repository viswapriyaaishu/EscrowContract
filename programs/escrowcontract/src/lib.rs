use anchor_lang::prelude::*;
use anchor_spl::{token_interface::{Token2022,Mint,TokenAccount,TransferChecked,CloseAccount,close_account,transfer_checked,TokenInterface},associated_token::{AssociatedToken}};

declare_id!("HxtkhuxuVmrLYCv6odhHqhQAKgexrqiL2x9C6H2mHB9j");

#[program]
pub mod escrow{
    use super::*;

    pub fn makeoffer(ctx:Context<MakeOffer>,id:u64,pertoken2price:u64,token1given:u64)->Result<()>{
        require!(token1given>0,CustomErrors::InvalidTokenQuantityError);
        let offeracc=&mut ctx.accounts.offeracc;
        offeracc.id=id;
        offeracc.user1=ctx.accounts.maker.key();
        offeracc.mint1=ctx.accounts.mint1.key();
        offeracc.mint2=ctx.accounts.mint2.key();
        offeracc.pertoken2price=pertoken2price;
        offeracc.token1given=token1given;
        offeracc.bump=ctx.bumps.offeracc;

        let cpi=CpiContext::new(ctx.accounts.token_program.to_account_info(),TransferChecked{
            from:ctx.accounts.makermint1ata.to_account_info(),
            to:ctx.accounts.vault.to_account_info(),
            mint:ctx.accounts.mint1.to_account_info(),
            authority:ctx.accounts.maker.to_account_info()
        });

        transfer_checked(cpi,token1given,ctx.accounts.mint1.decimals)?;
        Ok(())
    }

    pub fn canceloffer(ctx:Context<CancelOffer>)->Result<()>{
        let offeracc=ctx.accounts.offeracc.clone();
        let bump=&[offeracc.bump];
        let id=offeracc.id.to_le_bytes();
        let seeds=&[&[offeracc.user1.as_ref(),id.as_ref(),b"offer".as_ref(),bump][..]];

        let cpi=CpiContext::new_with_signer(ctx.accounts.token_program.to_account_info(),TransferChecked{
            from:ctx.accounts.vault.to_account_info(),
            to:ctx.accounts.makermint1ata.to_account_info(),
            mint:ctx.accounts.mint1.to_account_info(),
            authority:ctx.accounts.offeracc.to_account_info()
        },seeds);

        transfer_checked(cpi,offeracc.token1given,ctx.accounts.mint1.decimals)?;

        let cpi1=CpiContext::new_with_signer(ctx.accounts.token_program.to_account_info(),CloseAccount{
            account:ctx.accounts.vault.to_account_info(),
            destination:ctx.accounts.maker.to_account_info(),
            authority:ctx.accounts.offeracc.to_account_info()
        },seeds);

        close_account(cpi1)?;
        Ok(())
    }

    pub fn takeoffer(ctx:Context<TakeOffer>)->Result<()>{
        let offeracc=ctx.accounts.offeracc.clone();
        
        let tokenstogive=offeracc.token1given.checked_mul(offeracc.pertoken2price).ok_or(CustomErrors::OverFlowError)?;
        let cpi1=CpiContext::new(ctx.accounts.token_program.to_account_info(),TransferChecked{from:ctx.accounts.takermint2ata.to_account_info(),to:ctx.accounts.makermint2ata.to_account_info(),mint:ctx.accounts.mint2.to_account_info(),authority:ctx.accounts.taker.to_account_info()});

        transfer_checked(cpi1,tokenstogive,ctx.accounts.mint2.decimals)?;

        let bump=&[offeracc.bump];
        let id=offeracc.id.to_le_bytes();
        let seeds=&[&[offeracc.user1.as_ref(),id.as_ref(),b"offer",bump][..]];
        let cpi2=CpiContext::new_with_signer(ctx.accounts.token_program.to_account_info(),TransferChecked{from:ctx.accounts.vault.to_account_info(),to:ctx.accounts.takermint1ata.to_account_info(),mint:ctx.accounts.mint1.to_account_info(),authority:ctx.accounts.offeracc.to_account_info()},seeds);

        transfer_checked(cpi2,offeracc.token1given,ctx.accounts.mint1.decimals)?;

        let cpi3=CpiContext::new_with_signer(ctx.accounts.token_program.to_account_info(),CloseAccount{account:ctx.accounts.vault.to_account_info(),destination:ctx.accounts.maker.to_account_info(),authority:ctx.accounts.offeracc.to_account_info()},seeds);

        close_account(cpi3)?;

        Ok(())
    }
}


#[derive(Accounts)]
#[instruction(id:u64)]
pub struct MakeOffer<'info>{
#[account(mut)]
pub maker:Signer<'info>,

#[account(mint::token_program=token_program)]
mint1:InterfaceAccount<'info,Mint>,

#[account(mut,associated_token::mint=mint1,associated_token::authority=maker,associated_token::token_program=token_program)]
makermint1ata:Box<InterfaceAccount<'info,TokenAccount>>,

#[account(mint::token_program=token_program)]
pub mint2:InterfaceAccount<'info,Mint>,

#[account(init_if_needed,payer=maker,associated_token::mint=mint2,associated_token::authority=maker,associated_token::token_program=token_program)]
pub makermint2ata:Box<InterfaceAccount<'info,TokenAccount>>,

#[account(init,payer=maker,space=8+Offer::INIT_SPACE,seeds=[maker.key().as_ref(),id.to_le_bytes().as_ref(),b"offer"],bump)]
pub offeracc:Account<'info,Offer>,

#[account(init,payer=maker,associated_token::mint=mint1,associated_token::authority=offeracc,associated_token::token_program=token_program)]
pub vault:Box<InterfaceAccount<'info,TokenAccount>>,

pub token_program:Interface<'info,TokenInterface>,
pub associated_token_program:Program<'info,AssociatedToken>,
pub system_program:Program<'info,System>
}


#[derive(Accounts)]
pub struct CancelOffer<'info>{
    #[account(mut)]
    pub maker:Signer<'info>,

    #[account(mint::token_program=token_program)]
    pub mint1:InterfaceAccount<'info,Mint>,

    #[account(mut,associated_token::mint=mint1,associated_token::authority=maker,associated_token::token_program=token_program)]
    pub makermint1ata:Box<InterfaceAccount<'info,TokenAccount>>,

    #[account(mut,seeds=[maker.key().as_ref(),offeracc.id.to_le_bytes().as_ref(),b"offer"],bump=offeracc.bump,constraint=offeracc.mint1==mint1.key(),constraint=offeracc.user1==maker.key())]
    pub offeracc:Account<'info,Offer>,

    #[account(mut,associated_token::mint=mint1,associated_token::authority=offeracc,associated_token::token_program=token_program)]
    pub vault:Box<InterfaceAccount<'info,TokenAccount>>,

    pub token_program:Interface<'info,TokenInterface>,
    pub associated_token_program:Program<'info,AssociatedToken>,
    pub system_program:Program<'info,System>
}

#[derive(Accounts)]
pub struct TakeOffer<'info>{
    #[account(mut)]
    pub taker:Signer<'info>,

    #[account(mut,constraint=maker.key()==offeracc.user1)]
    pub maker:SystemAccount<'info>,

    #[account(mint::token_program=token_program)]
    pub mint1:InterfaceAccount<'info,Mint>,

    #[account(init_if_needed,payer=taker,associated_token::mint=mint1,associated_token::authority=taker,associated_token::token_program=token_program)]
    pub takermint1ata:Box<InterfaceAccount<'info,TokenAccount>>,

   #[account(mint::token_program=token_program)]
   pub mint2:InterfaceAccount<'info,Mint>,

   #[account(mut,associated_token::mint=mint2,associated_token::authority=taker,associated_token::token_program=token_program)]
   pub takermint2ata:Box<InterfaceAccount<'info,TokenAccount>>,

   #[account(init_if_needed,payer=taker,associated_token::mint=mint2,associated_token::authority=maker,associated_token::token_program=token_program)]
   pub makermint2ata:Box<InterfaceAccount<'info,TokenAccount>>,

   #[account(mut,seeds=[maker.key().as_ref(),offeracc.id.to_le_bytes().as_ref(),b"offer"],bump=offeracc.bump,constraint=offeracc.mint1==mint1.key(),constraint=offeracc.mint2==mint2.key(),constraint=offeracc.user1==maker.key(),close=maker)]
   pub offeracc:Account<'info,Offer>,

   #[account(mut,associated_token::mint=mint1,associated_token::authority=offeracc,associated_token::token_program=token_program)]
   pub vault:Box<InterfaceAccount<'info,TokenAccount>>,

   pub token_program:Interface<'info,TokenInterface>,
   pub associated_token_program:Program<'info,AssociatedToken>,
   pub system_program:Program<'info,System>
}

#[account]
#[derive(InitSpace)]
pub struct Offer{
    pub id:u64,
    pub user1:Pubkey,
    pub mint1:Pubkey,
    pub mint2:Pubkey,
    pub pertoken2price:u64,
    pub token1given:u64,
    pub bump:u8
}

#[error_code]
pub enum CustomErrors{
    #[msg("Tokens to be given must be greater than 0")]
    InvalidTokenQuantityError,
    #[msg("Overflow error")]
    OverFlowError
}