import { executeProspectSync, previewProspectSync } from "./lib/prospectSyncService";
import { prisma } from "./lib/db";
import test from "node:test";
import assert from "node:assert/strict";
import { parseProspectSheet, readProspectPipeline, SHEET_HEADERS } from "./lib/prospectSheet";

function sample(overrides:Record<number,string>={}) {
  const row=new Array(26).fill("");
  row[0]="Denver Mechanical";row[1]="https://denvermechanical.example";row[2]="denvermechanical.example";
  row[3]="HVAC";row[4]="Denver";row[5]="CO";row[8]="team@denvermechanical.example";
  row[16]="Public request form lacks scheduling";row[17]="Lead routing";row[19]="Ready";
  for(const [index,value] of Object.entries(overrides))row[Number(index)]=value;
  return row;
}
test("preserves the actual 26-column ATG prospecting schema and counts follow-ups",()=>{
  const result=parseProspectSheet({values:[SHEET_HEADERS, sample({22:"2026-11-17"}),sample({0:"Suppressed Business",23:"Yes",22:"2026-11-17"})]},"validID",new Date("2026-11-18T12:00:00Z"));
  assert.equal(result.prospectCount,2);
  assert.equal(result.followUpsDue,1);
  assert.equal(result.suppressedCount,1);
  assert.equal(result.byStage.Ready,2);
  assert.equal(result.rows[0]?.rowNumber,2);
});
test("fails closed on unexpected order or missing headers",()=>{
  const headers=[...SHEET_HEADERS];[headers[0],headers[1]]=[headers[1]!,headers[0]!];
  assert.throws(()=>parseProspectSheet({values:[headers,sample()]},"validID"),/headers changed/);
});
test("rejects unsafe website URLs and leaves source data unchanged",()=>{
  const row=sample({1:"javascript:alert(1)",13:"file:///etc/passwd"});
  const result=parseProspectSheet({values:[SHEET_HEADERS,row]},"validID");
  assert.equal(result.rows[0]?.website,"");
  assert.equal(result.rows[0]?.businessSourceUrl,"");
  assert.equal(row[1],"javascript:alert(1)");
});
test("reads via Replit Sheets connector without writing",async()=>{
  let name="",path="";
  const client={
    proxy:async (n:string,p:string)=>{name=n;path=p;return Response.json(p.includes("/values/") ? {values:[SHEET_HEADERS,sample()]} :
      {sheets:[{properties:{title:"Prospects",gridProperties:{rowCount:2}}}]});},
  };
  const result=await readProspectPipeline({sheetId:"testSpreadsheetIdentifier123",client,now:new Date("2026-11-18T12:00:00Z")});
  assert.equal(name,"google-sheet");
  assert.match(path,/\/v4\/spreadsheets\/testSpreadsheetIdentifier123\/values\//);
  assert.ok(!/append|batchUpdate|:send/.test(path));
  assert.equal(result.prospectCount,1);
});
test("does not include provider error response bodies",async()=>{
  await assert.rejects(readProspectPipeline({sheetId:"testSpreadsheetIdentifier123",client:{
    proxy:async()=>new Response(JSON.stringify({token:"secret"}),{status:403}),
  }}),/lacks access/);
});

test("preserves row identity after blank Sheet rows and fails on an incomplete provider page", async () => {
  let fail = false;
  const client = {proxy: async (_name: string, path: string) => {
    if (!path.includes("/values/")) return Response.json({sheets: [{properties: {title: "Prospects", gridProperties: {rowCount: 502}}}]});
    if (decodeURIComponent(path).includes("A1:Z500")) return Response.json({values: [SHEET_HEADERS, sample()]});
    if (fail) return new Response(null, {status: 502});
    return Response.json({values: [[], sample({0: "Later row", 23: "Yes"})]});
  }};
  const output = await readProspectPipeline({client});
  assert.deepEqual(output.rows.map(row => [row.rowNumber, row.doNotContact]), [[2, false], [502, true]]);
  assert.equal(output.dataTruncated, false);
  fail = true;
  await assert.rejects(readProspectPipeline({client}), /read failed/);
});

test("reviewed canonical Sheet sync recovers partial writes and preserves suppression", {skip: !process.env.ATG_INTEGRATION_DATABASE_URL}, async () => {
  process.env.DATABASE_URL = process.env.ATG_INTEGRATION_DATABASE_URL;
  const domain = "sync-fixture.example";
  const row = sample({1: "https://" + domain, 2: domain, 8: "info@" + domain});
  let partial = false;
  let writes = 0;
  const client = {proxy: async (_name: string, path: string, options?: {body?: string}) => {
    if (path.includes("batchUpdate")) {
      writes++;
      const data = JSON.parse(options?.body ?? "{}").data;
      row[0] = data[0].values[0][0];
      if (!partial) row[3] = data[1].values[0][0];
      return Response.json({totalUpdatedCells: partial ? 1 : 2});
    }
    if (!path.includes("/values/")) return Response.json({sheets:[{properties:{title:"Prospects",gridProperties:{rowCount:2}}}]});
    return Response.json({values: decodeURIComponent(path).includes("A2:X2") ? [row] : [SHEET_HEADERS,row]});
  }};
  const actor = await prisma.user.create({data: {email: "sync-fixture@example.invalid"}});
  try {
    const preview = (resolution?: "canonical") => previewProspectSync(prisma, domain, client, resolution);
    const apply = (digest: string, resolution?: "canonical") => executeProspectSync(domain, actor.id, digest, resolution, client, true);
    const imported = await apply((await preview()).digest);
    assert.equal(imported.status, "complete");
    const first = await prisma.atgProspect.findUniqueOrThrow({where: {domain}});
    assert.equal(first.status, "NEW");
    await prisma.atgProspect.update({where: {domain}, data: {businessName: "Canonical name", industry: "Canonical category"}});
    const outdated = await preview();
    row[3] = "Sheet changed";
    assert.equal((await apply(outdated.digest)).status, "changed");
    assert.deepEqual((await preview()).plan.conflicts, ["industry"]);
    partial = true;
    await assert.rejects(apply((await preview("canonical")).digest, "canonical"), /incomplete/);
    assert.equal((await preview()).lastAttempt?.action, "ATG_SYNC_REVIEW_REQUIRED");
    partial = false;
    const result = await apply((await preview("canonical")).digest, "canonical");
    assert.equal(result.status, "complete");
    assert.equal("canonicalId" in result && result.canonicalId, first.id);
    assert.equal(row[3], "Canonical category");
    assert.equal((await apply((await preview()).digest)).status, "complete");
    assert.equal(writes, 2);
    row[23] = "Yes";
    assert.equal((await apply((await preview()).digest)).status, "suppressed");
    row[23] = "";
    assert.equal((await preview()).blocked, true);
  } finally {
    await prisma.atgProspect.deleteMany({where:{domain}});
    await prisma.atgProspectSuppression.deleteMany({where:{key:{contains:domain}}});
    await prisma.auditLog.deleteMany({where:{actorUserId:actor.id}});
    await prisma.user.delete({where:{id:actor.id}});
    await prisma.$disconnect();
  }
});
