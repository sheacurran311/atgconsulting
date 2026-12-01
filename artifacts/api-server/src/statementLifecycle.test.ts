import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import express,{type RequestHandler} from "express";
import request from "supertest";
import {prisma} from "./lib/db";
import type {AuthedRequest} from "./lib/auth";
import {newContractBinding} from "./lib/engagementContract";
import {createStatementRouter} from "./routes/statementsOfWork";

test("statement revisions keep executed scope immutable and verify signed document custody",{
  skip:!process.env.ATG_INTEGRATION_DATABASE_URL,
},async()=>{
  process.env.DATABASE_URL=process.env.ATG_INTEGRATION_DATABASE_URL;
  const user=await prisma.user.create({data:{email:randomUUID()+"@example.invalid",client:{create:{}}},include:{client:true}});
  const clientId=user.client!.id;
  const intake=await prisma.discoveryIntake.create({data:{clientId,expiresAt:new Date("2030-01-01")}});
  const approvedAt=new Date();
  const quoteRows=[{label:"Discovery",amount:"100"}];
  const proposal=await prisma.discoveryProposal.create({data:{discoveryIntakeId:intake.id,status:"approved",approvedAt,
    scope:"Review two workflows",acceptanceClause:"Written authorization required",investment:JSON.stringify({quote:{workstreams:quoteRows,installments:quoteRows}}),
    deliveryPlanJson:JSON.stringify({milestones:[{title:"Review",deliverable:"Owner report"}]})}});
  const binding=newContractBinding({proposalId:proposal.id,approvedAt:approvedAt.toISOString(),statementOfWorkDigest:"original",
    additionalHourlyCents:10000,measurementVersion:1,estimateVersion:null,slaVersion:null,opportunities:[]});
  await prisma.engagementRevision.create({data:{clientId,workspace:intake.id,kind:"contract-binding",period:"",version:1,status:"internal",content:JSON.stringify(binding),actorUserId:user.id}});
  const auth:RequestHandler=(req,_res,next)=>{(req as AuthedRequest).atgUser={id:user.id,role:"ADMIN",clientId,isImpersonating:req.get("x-impersonate")==="yes"} as AuthedRequest["atgUser"];next();};
  const app=request(express().use(express.json(),createStatementRouter([auth])));
  const path="/admin/discovery/"+intake.id+"/statement-of-work";
  const save=(expectedVersion:number,change:Record<string,unknown>)=>app.post(path).send({expectedVersion,change});
  try{
    await app.get(path).set("x-impersonate","yes").expect(403);
    await save(0,{action:"approve"}).expect(409);
    await save(0,{action:"draft",terms:"Scoped weekday delivery"}).expect(201);
    await save(0,{action:"draft",terms:"Stale edit"}).expect(409);
    await save(1,{action:"review"}).expect(201);
    await save(2,{action:"approve"}).expect(201);
    const doc=await prisma.document.create({data:{title:"Signed statement",clientId,mime:"application/pdf",size:2,storageKey:randomUUID(),contentSha256:"a".repeat(64)}});
    const execution={action:"execute",documentId:doc.id,retention:"Per the accepted agreement"};
    await save(3,execution).expect(409);
    await prisma.discoveryProposal.update({where:{id:proposal.id},data:{acceptedAt:new Date()}});
    await save(3,{...execution,documentId:"other-document"}).expect(409);
    const executed=await save(3,execution).expect(201);
    assert.equal(executed.body.content.execution.sha256,doc.contentSha256);
    assert.equal(executed.body.content.execution.approvedVersion,3);
    const amendment=await save(4,{action:"draft",terms:"Revised timing"}).expect(201);
    assert.equal(amendment.body.content.amends,4);
    const original=await prisma.engagementRevision.findFirstOrThrow({where:{clientId,kind:"sow",version:4}});
    assert.equal(JSON.parse(original.content).terms,"Scoped weekday delivery");
  }finally{
    await prisma.discoveryProposal.delete({where:{id:proposal.id}});
    await prisma.discoveryIntake.delete({where:{id:intake.id}});
    await prisma.user.delete({where:{id:user.id}});
    await prisma.$disconnect();
  }
});
