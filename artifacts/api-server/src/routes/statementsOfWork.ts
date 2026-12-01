import {Router} from "express";
import {Prisma} from "@prisma/client";
import {z} from "zod";
import {prisma} from "../lib/db";
import {withUser,requireAdmin,type AuthedRequest} from "../lib/auth";
import {contractBindingFor} from "../lib/engagementContract";
import {savedQuote} from "../lib/customQuote";


const path="/admin/discovery/:id/statement-of-work";
const note=z.string().trim().min(1).max(10000);
const change=z.discriminatedUnion("action",[
  z.object({action:z.literal("draft"),terms:note}),
  z.object({action:z.literal("review")}),
  z.object({action:z.literal("approve")}),
  z.object({action:z.literal("execute"),documentId:note,retention:note}),
]);
const request=z.object({expectedVersion:z.number().int().nonnegative(),change});
export function createStatementRouter(auth=[withUser,requireAdmin]) {
const router=Router();
router.use(path,...auth,(req,res,next)=>{
  res.set("Cache-Control","private, no-store");
  const actor=(req as AuthedRequest).atgUser;
  if(!actor || actor.role!=="ADMIN" || actor.isImpersonating){res.sendStatus(403);return;}
  next();
});
router.get(path,async(req,res)=>{
  const workspace=String(req.params.id);
  const intake=await prisma.discoveryIntake.findUnique({where:{id:workspace},select:{clientId:true}});
  if(!intake?.clientId){res.sendStatus(404);return;}
  const where={clientId:intake.clientId,workspace,kind:"sow",period:""};
  const [latest,documents]=await Promise.all([
    prisma.engagementRevision.findFirst({where,orderBy:{version:"desc"}}),
    prisma.document.findMany({where:{clientId:intake.clientId,visibleToClient:true,contentSha256:{not:null}},select:{id:true,title:true},orderBy:{createdAt:"desc"}})
  ]);
  res.json({latest:latest && {version:latest.version,status:latest.status,content:JSON.parse(latest.content)},documents});
});
router.post(path,async(req,res)=>{
  const input=request.safeParse(req.body);
  if(!input.success){res.status(422).json({error:"Invalid statement of work revision."});return;}
  const actor=(req as AuthedRequest).atgUser!;
  const workspace=String(req.params.id);
  const {expectedVersion,change}=input.data;
  try{
    const result=await prisma.$transaction(async db=>{
      const proposal=await db.discoveryProposal.findUnique({where:{discoveryIntakeId:workspace}});
      const intake=await db.discoveryIntake.findUnique({where:{id:workspace},select:{clientId:true}});
      const clientId=intake?.clientId;
      if(!proposal?.approvedAt || !clientId)return null;
      const scope={clientId,workspace};
      const where={...scope,kind:"sow",period:""};
      const previous=await db.engagementRevision.findFirst({where,orderBy:{version:"desc"}});
      if((previous?.version ?? 0)!==expectedVersion)return null;
      const binding=await contractBindingFor(db,scope,proposal.id);
      if(!binding)return null;
      let content=previous && JSON.parse(previous.content);
      let status:string;
      switch(change.action){
        case "draft":{
          const quote=savedQuote(proposal.investment);
          if(!quote)return null;
          const acceptedChanges=await db.engagementRevision.findMany({where:{...scope,kind:"change",status:"accepted"},
            orderBy:[{period:"asc"},{version:"desc"}],distinct:["period"],select:{period:true,version:true}});
          content={changeOrders:acceptedChanges.map(row=>({reference:row.period,version:row.version})),proposalId:proposal.id,approvedAt:proposal.approvedAt.toISOString(),scope:proposal.scope,
            milestones:JSON.parse(proposal.deliveryPlanJson).milestones.map((row:{title:string;deliverable:string})=>({title:row.title,deliverable:row.deliverable})),
            acceptance:proposal.acceptanceClause,terms:change.terms,workstreams:quote.workstreams,installments:quote.installments,
            additionalHourlyCents:binding.additionalHourlyCents,estimateVersion:binding.estimateVersion,measurementVersion:binding.measurementVersion,
            slaVersion:binding.slaVersion,bindingDigest:binding.digest,amends:previous?.status==="executed"?previous.version:content?.amends ?? null};
          status="draft";break;
        }
        case "review":if(previous?.status!=="draft")return null;status="review";break;
        case "approve":if(previous?.status!=="review")return null;status="approved";break;
        case "execute":{
          if(previous?.status!=="approved" || !proposal.acceptedAt)return null;
          const doc=await db.document.findFirst({where:{id:change.documentId,clientId,visibleToClient:true,contentSha256:{not:null}}});
          if(!doc)return null;
          content={...content,execution:{documentId:doc.id,sha256:doc.contentSha256,approvedVersion:previous.version,retention:change.retention}};
          status="executed";break;
        }
      }
      return db.engagementRevision.create({data:{...where,version:expectedVersion+1,status,content:JSON.stringify(content),actorUserId:actor.id}});
    },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
    if(!result){res.status(409).json({error:"Review the latest revision, approved scope and document before continuing."});return;}
    res.status(201).json({version:result.version,status:result.status,content:JSON.parse(result.content)});
  }catch(error){
    if(error instanceof Prisma.PrismaClientKnownRequestError && ["P2002","P2034"].includes(error.code)){res.sendStatus(409);return;}
    throw error;
  }
});
return router;
}
export default createStatementRouter();
