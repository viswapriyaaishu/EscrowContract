import * as anchor from "@coral-xyz/anchor";
import { Program,BN } from "@coral-xyz/anchor";
import { Escrow } from "../target/types/escrow";
import {mintTo,createMint,getAssociatedTokenAddressSync,TOKEN_2022_PROGRAM_ID,ASSOCIATED_TOKEN_PROGRAM_ID,getOrCreateAssociatedTokenAccount} from "@solana/spl-token"
import {expect} from "chai"

describe("escrowcontract", () => {
  // Configure the client to use the local cluster.
  anchor.setProvider(anchor.AnchorProvider.env());

  const program = anchor.workspace.escrow as Program<Escrow>;
  const connection=anchor.getProvider().connection;
  const payee=anchor.getProvider().wallet.payer
  const user1=anchor.web3.Keypair.generate();
  const user2=anchor.web3.Keypair.generate();
   const user3=anchor.web3.Keypair.generate();
  const user4=anchor.web3.Keypair.generate();
  let userarr=[user1,user2,user3,user4]
  let mint1:anchor.web3.PublicKey;
  let mint2:anchor.web3.PublicKey;
  let mint3:anchor.web3.PublicKey;

  let user1mint1ata:any;
  let user2mint2ata:any;
  let user3mint3ata:any;

  it("Transferring 3SOL to each",async()=>{
    for(let i=0;i<userarr.length;i++){
      const tx=new anchor.web3.Transaction().add(anchor.web3.SystemProgram.transfer({fromPubkey:payee.publicKey,toPubkey:userarr[i].publicKey,lamports:3*anchor.web3.LAMPORTS_PER_SOL}))

      await anchor.getProvider().sendAndConfirm(tx,[payee])
      
    }
  })

  it("Setting up mints and atas for user1,user2,user3",async()=>{
    mint1=await createMint(connection,user1,user1.publicKey,user1.publicKey,6,undefined,undefined,TOKEN_2022_PROGRAM_ID)

    mint2=await createMint(connection,user2,user2.publicKey,user2.publicKey,6,undefined,undefined,TOKEN_2022_PROGRAM_ID)

    mint3=await createMint(connection,user3,user3.publicKey,user3.publicKey,7,undefined,undefined,TOKEN_2022_PROGRAM_ID)

    user1mint1ata=await getOrCreateAssociatedTokenAccount(connection,user1,mint1,user1.publicKey,false,"confirmed",{ commitment: "confirmed" },TOKEN_2022_PROGRAM_ID,ASSOCIATED_TOKEN_PROGRAM_ID)

    user2mint2ata=await getOrCreateAssociatedTokenAccount(connection,user2,mint2,user2.publicKey,false,"confirmed",{ commitment: "confirmed" },TOKEN_2022_PROGRAM_ID,ASSOCIATED_TOKEN_PROGRAM_ID)

    user3mint3ata=await getOrCreateAssociatedTokenAccount(connection,user3,mint3,user3.publicKey,false,"confirmed",{commitment:"confirmed"},TOKEN_2022_PROGRAM_ID,ASSOCIATED_TOKEN_PROGRAM_ID)

    await mintTo(connection,user1,mint1,user1mint1ata.address,user1,1000,[],undefined,TOKEN_2022_PROGRAM_ID)

    await mintTo(connection,user2,mint2,user2mint2ata.address,user2,1000,[],undefined,TOKEN_2022_PROGRAM_ID)

    await mintTo(connection,user3,mint3,user3mint3ata.address,user3,1500,[],undefined,TOKEN_2022_PROGRAM_ID)
  })

  it("Make offer by user1 with id 1", async () => {
    // Add your test here.
 
    const user1mint2ata=getAssociatedTokenAddressSync(mint2,user1.publicKey,false,TOKEN_2022_PROGRAM_ID)
    const id=new BN(1)
    
    const [offerpda]=anchor.web3.PublicKey.findProgramAddressSync([user1.publicKey.toBuffer(),id.toArrayLike(Buffer,'le',8),Buffer.from("offer")],program.programId)
    
   const vaultpda=getAssociatedTokenAddressSync(mint1,offerpda,true,TOKEN_2022_PROGRAM_ID)

    
    const tx = await program.methods.makeoffer(id,new BN(20),new BN(15)).accounts({maker:user1.publicKey,mint1:mint1,mint2:mint2,makermint1Ata:user1mint1ata.address,makermint2Ata:user1mint2ata,offeracc:offerpda,vault:vaultpda,tokenProgram:TOKEN_2022_PROGRAM_ID}).signers([user1]).rpc()
  
    const user1mint1acc=await anchor.getProvider().connection.getTokenAccountBalance(user1mint1ata.address)

    const user1mint2acc=await anchor.getProvider().connection.getTokenAccountBalance(user1mint2ata)

   const vaultacc=await anchor.getProvider().connection.getTokenAccountBalance(vaultpda)


   expect(Number(vaultacc.value.amount)).to.equal(15)
   expect(Number(user1mint1acc.value.amount)).to.equal(985)
   expect(Number(user1mint2acc.value.amount)).to.equal(0)
   
    
    console.log("Your transaction signature", tx);
  });

  it("Take Offer by user2 with id 1",async()=>{
    const id=new BN(1)

    const user1mint2ata=getAssociatedTokenAddressSync(mint2,user1.publicKey,false,TOKEN_2022_PROGRAM_ID)

    const user2mint1ata=getAssociatedTokenAddressSync(mint1,user2.publicKey,false,TOKEN_2022_PROGRAM_ID)

    const user2mint2ata=getAssociatedTokenAddressSync(mint2,user2.publicKey,false,TOKEN_2022_PROGRAM_ID)

    const [offerpda]=anchor.web3.PublicKey.findProgramAddressSync([user1.publicKey.toBuffer(),id.toArrayLike(Buffer,'le',8),Buffer.from("offer")],program.programId)

    const vaultpda=getAssociatedTokenAddressSync(mint1,offerpda,true,TOKEN_2022_PROGRAM_ID)

    const tx2=await program.methods.takeoffer().accounts({maker:user1.publicKey,taker:user2.publicKey,takermint2Ata:user2mint2ata,makermint2Ata:user1mint2ata,takermint1Ata:user2mint1ata,offeracc:offerpda,vault:vaultpda,mint1:mint1,mint2:mint2,tokenProgram:TOKEN_2022_PROGRAM_ID}).signers([user2]).rpc()

    const user2mint2acc=await anchor.getProvider().connection.getTokenAccountBalance(user2mint2ata)

    const user1mint2acc=await anchor.getProvider().connection.getTokenAccountBalance(user1mint2ata) 

    const user2mint1acc=await anchor.getProvider().connection.getTokenAccountBalance(user2mint1ata)

    expect(Number(user2mint1acc.value.amount)).to.equal(15)
    expect(Number(user2mint2acc.value.amount)).to.equal(700)
    expect(Number(user1mint2acc.value.amount)).to.equal(300)

  })
  it("Make offer by user1 with id 2", async () => {
    // Add your test here.
 
    const user1mint2ata=getAssociatedTokenAddressSync(mint2,user1.publicKey,false,TOKEN_2022_PROGRAM_ID)
    const id=new BN(2)
    
    const [offerpda]=anchor.web3.PublicKey.findProgramAddressSync([user1.publicKey.toBuffer(),id.toArrayLike(Buffer,'le',8),Buffer.from("offer")],program.programId)
    
   const vaultpda=getAssociatedTokenAddressSync(mint1,offerpda,true,TOKEN_2022_PROGRAM_ID)
     const prevuser1mint1acc=await anchor.getProvider().connection.getTokenAccountBalance(user1mint1ata.address)

     const prevuser1mint2acc=await anchor.getProvider().connection.getTokenAccountBalance(user1mint2ata)
    
    const tx = await program.methods.makeoffer(id,new BN(20),new BN(30)).accounts({maker:user1.publicKey,mint1:mint1,mint2:mint2,makermint1Ata:user1mint1ata.address,makermint2Ata:user1mint2ata,offeracc:offerpda,vault:vaultpda,tokenProgram:TOKEN_2022_PROGRAM_ID}).signers([user1]).rpc()
  
    const curruser1mint1acc=await anchor.getProvider().connection.getTokenAccountBalance(user1mint1ata.address)

    const user1mint2acc=await anchor.getProvider().connection.getTokenAccountBalance(user1mint2ata)

    const vaultacc=await anchor.getProvider().connection.getTokenAccountBalance(vaultpda)


   expect(Number(vaultacc.value.amount)).to.equal(30)
   expect(Number(prevuser1mint1acc.value.amount)-Number(curruser1mint1acc.value.amount)).to.equal(30)
   expect(Number(user1mint2acc.value.amount)).to.equal(Number(prevuser1mint2acc.value.amount))
   
    
    console.log("Your transaction signature", tx);
  });

  it("Cancel offer by user1 with id 2",async()=>{
    const id=new BN(2)
    const [offerpda]=anchor.web3.PublicKey.findProgramAddressSync([user1.publicKey.toBuffer(),id.toArrayLike(Buffer,"le",8),Buffer.from("offer")],program.programId)

    const vaultpda=getAssociatedTokenAddressSync(mint1,offerpda,true,TOKEN_2022_PROGRAM_ID)

    const makermint1ata=getAssociatedTokenAddressSync(mint1,user1.publicKey,false,TOKEN_2022_PROGRAM_ID)
     let prevmakermint1acc=await anchor.getProvider().connection.getTokenAccountBalance(makermint1ata)

    const tx3=await program.methods.canceloffer().accounts({maker:user1.publicKey,mint1:mint1,makermint1Ata:makermint1ata,offeracc:offerpda,vault:vaultpda,tokenProgram:TOKEN_2022_PROGRAM_ID}).signers([user1]).rpc()

    let currmakermint1acc=await anchor.getProvider().connection.getTokenAccountBalance(makermint1ata)

  expect(Number(currmakermint1acc.value.amount)-Number(prevmakermint1acc.value.amount)).to.equal(30)


  })
    it("Make offer by user2 with id 1", async () => {
    // Add your test here.
 
    const user2mint2ata=getAssociatedTokenAddressSync(mint2,user2.publicKey,false,TOKEN_2022_PROGRAM_ID)

    const user2mint3ata=getAssociatedTokenAddressSync(mint3,user2.publicKey,false,TOKEN_2022_PROGRAM_ID)
    const id=new BN(1)
    
    const [offerpda]=anchor.web3.PublicKey.findProgramAddressSync([user2.publicKey.toBuffer(),id.toArrayLike(Buffer,'le',8),Buffer.from("offer")],program.programId)
    
   const vaultpda=getAssociatedTokenAddressSync(mint2,offerpda,true,TOKEN_2022_PROGRAM_ID)

    
    const tx = await program.methods.makeoffer(id,new BN(20),new BN(15)).accounts({maker:user2.publicKey,mint1:mint2,mint2:mint3,makermint1Ata:user2mint2ata,makermint2Ata:user2mint3ata,offeracc:offerpda,vault:vaultpda,tokenProgram:TOKEN_2022_PROGRAM_ID}).signers([user2]).rpc()
  
    const user2mint2acc=await anchor.getProvider().connection.getTokenAccountBalance(user2mint2ata)

    const user2mint3acc=await anchor.getProvider().connection.getTokenAccountBalance(user2mint3ata)

   const vaultacc=await anchor.getProvider().connection.getTokenAccountBalance(vaultpda)


   expect(Number(vaultacc.value.amount)).to.equal(15)
   expect(Number(user2mint2acc.value.amount)).to.equal(685)
   expect(Number(user2mint3acc.value.amount)).to.equal(0)
   
    
    console.log("Your transaction signature", tx);
  });

  it("Take Offer by user3 with id 1",async()=>{
    const id=new BN(1)

    const user2mint3ata=getAssociatedTokenAddressSync(mint3,user2.publicKey,false,TOKEN_2022_PROGRAM_ID)

    const user3mint2ata=getAssociatedTokenAddressSync(mint2,user3.publicKey,false,TOKEN_2022_PROGRAM_ID)

    const user3mint3ata=getAssociatedTokenAddressSync(mint3,user3.publicKey,false,TOKEN_2022_PROGRAM_ID)

    const [offerpda]=anchor.web3.PublicKey.findProgramAddressSync([user2.publicKey.toBuffer(),id.toArrayLike(Buffer,'le',8),Buffer.from("offer")],program.programId)

    const vaultpda=getAssociatedTokenAddressSync(mint2,offerpda,true,TOKEN_2022_PROGRAM_ID)

    const tx2=await program.methods.takeoffer().accounts({maker:user2.publicKey,taker:user3.publicKey,takermint2Ata:user3mint3ata,makermint2Ata:user2mint3ata,takermint1Ata:user3mint2ata,offeracc:offerpda,vault:vaultpda,mint1:mint2,mint2:mint3,tokenProgram:TOKEN_2022_PROGRAM_ID}).signers([user3]).rpc()

    const user2mint2acc=await anchor.getProvider().connection.getTokenAccountBalance(user3mint3ata)

    const user1mint2acc=await anchor.getProvider().connection.getTokenAccountBalance(user2mint3ata) 

    const user2mint1acc=await anchor.getProvider().connection.getTokenAccountBalance(user3mint2ata)

    expect(Number(user2mint1acc.value.amount)).to.equal(15)
    expect(Number(user2mint2acc.value.amount)).to.equal(1200)
    expect(Number(user1mint2acc.value.amount)).to.equal(300)

  })
  
});
