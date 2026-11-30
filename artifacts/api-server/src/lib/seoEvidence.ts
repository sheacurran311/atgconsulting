import { z } from "zod";
import { detectSeoFindings } from "./seoMonitoring";

const date = z.string().date();
const count = z.number().int().nonnegative().max(1_000_000_000);
const measure = z.number().finite().nonnegative().max(1_000_000_000);
const text = z.string().trim().min(1).max(500);
const window = {start: date, end: date};
export const gscPeriod = z.object({...window, clicks: count, impressions: count,
  ctr: z.number().min(0).max(1), averagePosition: measure,
}).strict();
export const gaPeriod = z.object({...window, organicSessions: count, keyEvents: measure}).strict();
export const seoSnapshot = z.object({searchConsole: gscPeriod, analytics: gaPeriod.optional()}).strict();
const source = z.object({property: text, baselineReference: text, currentReference: text}).strict();
const citation = z.string().trim().max(400).url().refine(input => /^https?:\/\//i.test(input));

export const SeoEvidenceInput = z.object({
  period: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
  querySet: z.object({reference: z.string().regex(/^[A-Z0-9][A-Z0-9-]{0,39}$/), version: z.number().int().positive()}).strict().optional(),
  measurement: z.object({version: z.number().int().positive(), kpiId: z.literal("search-clicks"), workstreamId: z.string().uuid()}).strict().optional(),
  gsc: source,
  ga4: source.nullable(),
  previous: seoSnapshot,
  current: seoSnapshot,
  notes: z.string().trim().min(1).max(2000),
  actions: z.array(z.object({action: text, owner: text, due: date, status: z.enum(["proposed", "approved", "verified"]),
    evidence: z.string().trim().max(500),
  }).strict()).max(15),
  aeo: z.array(z.object({
    queryReference: z.string().trim().regex(/^[A-Z0-9][A-Z0-9-]{0,39}$/).optional(),
    queryVersion: z.number().int().positive().optional(),
    model: text.optional(),
    limitations: text.optional(),
    question: text, platform: text, sampledOn: date, locationContext: text, observedMention: z.boolean(), citations: z.array(citation).max(10),
  }).strict()).max(25),
}).strict().superRefine((input, ctx) => {
  const issue = (message: string) => ctx.addIssue({code: "custom", message});
  if (!!input.ga4 !== (!!input.previous.analytics && !!input.current.analytics) ||
      !!input.previous.analytics !== !!input.current.analytics) issue("GA4 requires its own authorized source and two windows.");
  for (const [prior, current] of [[input.previous.searchConsole, input.current.searchConsole], [input.previous.analytics, input.current.analytics]] as const) {
    if (!prior || !current) continue;
    if (prior.start > prior.end || current.start > current.end || prior.end >= current.start) issue("SEO observation windows must be chronological and non-overlapping.");
    if (!current.end.startsWith(input.period)) issue("The current window must end during the report month.");
  }
  if ([input.previous.searchConsole, input.current.searchConsole].some(item => item.clicks > item.impressions)) issue("Search clicks cannot exceed impressions in the same aggregate.");
  if (input.querySet && (!input.aeo.length || input.aeo.some(row => !row.queryReference || !row.queryVersion))) {
    issue("A query set requires at least one tracked query and a version for every sample.");
  }
  for (const row of input.aeo) {
    if (!!row.queryReference !== !!row.queryVersion) issue("A tracked query requires both a reference and version.");
    if (row.queryReference && !row.limitations) issue("Record the collection limitations for each tracked query.");
  }
  if (input.actions.some(action => action.status === "verified" && !action.evidence)) issue("Verified actions require evidence.");
  try {detectSeoFindings(input.previous, input.current);}
  catch {issue("Use valid calendar dates and equal-length windows for each source.");}
});
export type SeoEvidenceInput = z.infer<typeof SeoEvidenceInput>;
export const summarizeSeo = (input: SeoEvidenceInput) => detectSeoFindings(input.previous, input.current);


type AeoSample = SeoEvidenceInput["aeo"][number];
export function aeoIdentity(row: AeoSample) {
  return row.queryReference ? JSON.stringify([row.queryReference, row.queryVersion]) : null;
}
export function aeoScope(row: AeoSample) {
  return JSON.stringify([row.question, row.platform, row.model ?? "", row.locationContext].map(value => value.trim().toLowerCase()));
}
export function conflictingAeoVersions(samples: AeoSample[]) {
  const versions = new Map<string, string>();
  return samples.some(sample => {
    const identity = aeoIdentity(sample);
    if (!identity) return false;
    const scope = aeoScope(sample);
    const prior = versions.get(identity);
    if (prior !== undefined && prior !== scope) return true;
    versions.set(identity, scope);
    return false;
  });
}

export function conflictingAeoSets(reports: Pick<SeoEvidenceInput, "querySet" | "aeo">[]) {
  const definitions = new Map<string, string>();
  return reports.some(report => {
    if (!report.querySet) return false;
    const key = JSON.stringify([report.querySet.reference, report.querySet.version]);
    const members = JSON.stringify([...new Set(report.aeo.map(sample => aeoIdentity(sample)))].sort());
    const prior = definitions.get(key);
    definitions.set(key, members);
    return prior !== undefined && prior !== members;
  });
}

export function reviewedSeoSource(input: SeoEvidenceInput, reportVersion: number) {
  return {version: reportVersion, measurement: input.measurement ?? null, searchConsole: {
    baseline: input.previous.searchConsole.clicks, clicks: input.current.searchConsole.clicks,
    impressions: input.current.searchConsole.impressions,
  }, ga4: input.current.analytics ? {organicSessions: input.current.analytics.organicSessions, keyEvents: input.current.analytics.keyEvents} : null,
  aeo: {samples: input.aeo.length, mentions: input.aeo.filter(row => row.observedMention).length, querySet: input.querySet ?? null}};
}
