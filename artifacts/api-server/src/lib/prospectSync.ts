import { createHash } from "node:crypto";
import { normalizeProspectDomain } from "./prospecting";
import { contactIdentity } from "./prospectSuppression";
import type { Pipeline, SheetProspect } from "./prospectSheet";

export type ProspectSyncFields = {businessName: string; industry: string};
export type CanonicalProspect = ProspectSyncFields & {id: string; domain: string; updatedAt: Date; status: string};
export const syncFields = (row: SheetProspect): ProspectSyncFields => ({businessName: row.businessName, industry: row.category});
const fields = ["businessName", "industry"] as const;
export const syncDigest = (values: unknown) => createHash("sha256").update(JSON.stringify(values)).digest("hex");

export function sheetIdentity(pipeline: Pipeline, domain: string) {
  if (pipeline.dataTruncated) throw new Error("Complete Sheet coverage is required for reconciliation.");
  const rows = pipeline.rows.filter(row => normalizeProspectDomain(row.domain) === domain ||
    normalizeProspectDomain(row.website) === domain);
  if (rows.length !== 1) throw new Error("The Sheet must contain exactly one row for this official domain.");
  const row = rows[0]!;
  if (!row.website.startsWith("https://") || normalizeProspectDomain(row.website) !== domain || normalizeProspectDomain(row.domain) !== domain) {
    throw new Error("The Sheet domain and official HTTPS website do not agree.");
  }
  const email = contactIdentity(row.contactEmail);
  if (email && pipeline.rows.some(item => item.rowNumber !== row.rowNumber && contactIdentity(item.contactEmail) === email)) {
    throw new Error("This email appears on multiple Sheet identities. Review the source rows.");
  }
  return row;
}

export function planProspectSync(sheet: ProspectSyncFields, canonical: ProspectSyncFields | null,
  baseline: ProspectSyncFields | null, resolution?: "sheet" | "canonical") {
  if (!canonical) return {desired: sheet, conflicts: [], toSheet: false, toCanonical: true};
  const desired = {...canonical};
  const conflicts: (typeof fields)[number][] = [];
  for (const field of fields) {
    if (sheet[field] === canonical[field]) continue;
    if (!baseline || (sheet[field] !== baseline[field] && canonical[field] !== baseline[field])) {
      if (!resolution) conflicts.push(field);
      if (resolution === "sheet") desired[field] = sheet[field];
    } else if (canonical[field] === baseline[field]) desired[field] = sheet[field];
  }
  return {desired, conflicts, toSheet: fields.some(field => desired[field] !== sheet[field]),
    toCanonical: fields.some(field => desired[field] !== canonical[field])};
}
