import { ReplitConnectors } from "@replit/connectors-sdk";
import type { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { readProspectPipeline, type SheetProspect } from "./prospectSheet";
import { planProspectSync, sheetIdentity, syncDigest, syncFields, type ProspectSyncFields } from "./prospectSync";
import { isSuppressed, suppressProspect, suppressionKeys } from "./prospectSuppression";

type Database = Pick<Prisma.TransactionClient, "atgProspect" | "auditLog" | "atgProspectSuppression">;
type Connector = Pick<ReplitConnectors, "proxy">;
const entity = "AtgProspectSync";
type Resolution = "sheet" | "canonical";

export async function previewProspectSync(db: Database, domain: string, connector: Connector, resolution?: Resolution) {
  const pipeline = await readProspectPipeline({client: connector});
  const sheet = sheetIdentity(pipeline, domain);
  const entityId = syncDigest([pipeline.spreadsheetId, domain]);
  const [canonical, saved, lastAttempt, suppressed] = await Promise.all([
    db.atgProspect.findUnique({where: {domain}, select: {id: true, domain: true, businessName: true, industry: true, status: true, updatedAt: true}}),
    db.auditLog.findFirst({where: {entity, entityId, action: "ATG_SYNC_COMPLETE"}, orderBy: {createdAt: "desc"}}),
    db.auditLog.findFirst({where: {entity, entityId}, orderBy: {createdAt: "desc"}, select: {action: true, createdAt: true}}),
    isSuppressed(db, suppressionKeys(domain, sheet.contactEmail)),
  ]);
  const baseline = saved ? (JSON.parse(saved.meta) as {fields: ProspectSyncFields}).fields : null;
  const plan = planProspectSync(syncFields(sheet), canonical, baseline, resolution);
  const digest = syncDigest([entityId, sheet, canonical, saved?.id ?? null, resolution ?? null, suppressed]);
  return {sheet, canonical, baseline, entityId, spreadsheetId: pipeline.spreadsheetId, digest, plan, lastAttempt,
    blocked: suppressed || sheet.doNotContact || canonical?.status === "SUPPRESSED"};
}

export async function writeSyncFields(connector: Connector, spreadsheetId: string, sheet: SheetProspect, desired: ProspectSyncFields) {
  const base = "/v4/spreadsheets/" + encodeURIComponent(spreadsheetId);
  const range = encodeURIComponent("'Prospects'!A" + sheet.rowNumber + ":X" + sheet.rowNumber);
  async function read() {
    const response = await connector.proxy("google-sheet", base + "/values/" + range + "?valueRenderOption=FORMATTED_VALUE");
    if (!response.ok) throw new Error("Unable to recheck the exact Sheet row.");
    const payload = await response.json() as {values?: unknown[][]};
    return payload.values?.[0] ?? [];
  }
  const match = (row: unknown[]) => row[2] === sheet.domain && String(row[8] ?? "").trim().toLowerCase() === sheet.contactEmail.toLowerCase() &&
    !/^(yes|true|1|y)$/i.test(String(row[23] ?? "").trim());
  const now = await read();
  if (!match(now) || now[0] !== sheet.businessName || String(now[3] ?? "") !== sheet.category) throw new Error("The Sheet row changed. Refresh the sync preview.");
  const response = await connector.proxy("google-sheet", base + "/values:batchUpdate", {
    method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({
      valueInputOption: "RAW", data: [
        {range: "'Prospects'!A" + sheet.rowNumber, values: [[desired.businessName]]},
        {range: "'Prospects'!D" + sheet.rowNumber, values: [[desired.industry]]},
      ],
    }),
  });
  if (!response.ok) throw new Error("The provider did not confirm the write. Review the row and retry.");
  const verified = await read();
  if (!match(verified) || verified[0] !== desired.businessName || String(verified[3] ?? "") !== desired.industry) {
    throw new Error("The Sheet write was incomplete. Refresh the preview to recover.");
  }
}

export async function executeProspectSync(domain: string, actorUserId: string, expectedDigest: string,
  resolution?: Resolution, connector: Connector = new ReplitConnectors(), allowWrites = process.env.ATG_ENABLE_SHEET_WRITEBACK === "true") {
  const initial = await previewProspectSync(prisma, domain, connector, resolution);
  if (expectedDigest !== initial.digest) return {status: "changed" as const};
  if (initial.blocked) {
    if (initial.sheet.doNotContact) await suppressProspect(prisma, suppressionKeys(domain, initial.sheet.contactEmail), actorUserId, "atg-prospect-sheet");
    return {status: "suppressed" as const};
  }
  if (initial.plan.conflicts.length) return {status: "conflict" as const};
  if (initial.plan.toSheet && !allowWrites) return {status: "write-disabled" as const};
  const intent = await prisma.auditLog.create({data: {entity, entityId: initial.entityId, actorUserId, action: "ATG_SYNC_STARTED",
    meta: JSON.stringify({digest: expectedDigest, fields: initial.plan.desired})}});
  try {
    return await prisma.$transaction(async db => {
      await db.$queryRaw`SELECT pg_advisory_xact_lock(529416835)::text`;
      const fresh = await previewProspectSync(db, domain, connector, resolution);
      if (fresh.digest !== expectedDigest || fresh.blocked) return {status: "changed" as const};
      let id = fresh.canonical?.id;
      if (fresh.plan.toCanonical) {
        if (!fresh.canonical) {
          const created = await db.atgProspect.create({data: {domain, website: fresh.sheet.website, ...fresh.plan.desired}});
          id = created.id;
        } else {
          const result = await db.atgProspect.updateMany({where: {id: fresh.canonical.id, updatedAt: fresh.canonical.updatedAt,
            status: {not: "SUPPRESSED"}}, data: fresh.plan.desired});
          if (!result.count) return {status: "changed" as const};
        }
      }
      if (fresh.plan.toSheet) await writeSyncFields(connector, fresh.spreadsheetId, fresh.sheet, fresh.plan.desired);
      await db.auditLog.create({data: {entity, entityId: fresh.entityId, actorUserId, action: "ATG_SYNC_COMPLETE",
        meta: JSON.stringify({intentId: intent.id, canonicalId: id, fields: fresh.plan.desired})}});
      return {status: "complete" as const, canonicalId: id};
    }, {timeout: 25_000});
  } catch (error) {
    await prisma.auditLog.create({data: {entity, entityId: initial.entityId, actorUserId, action: "ATG_SYNC_REVIEW_REQUIRED",
      meta: JSON.stringify({intentId: intent.id, fields: initial.plan.desired})}});
    throw error;
  }
}
