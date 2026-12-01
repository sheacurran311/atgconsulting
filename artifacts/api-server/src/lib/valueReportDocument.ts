import { escapeHtml } from "./html";
import { summarizeValue, type ValueReportInput } from "./engagementWorkspace";
import type { sumFinancialLedger } from "./financialBenefitLedger";

export type ReviewedReportEvidence = {
  measurementVersion: number | null;
  searchEvidence?: ReturnType<typeof import("./seoEvidence").reviewedSeoSource> | null;
  observations?: ReturnType<typeof import("./observationReview").reviewObservation>[];
  slaCoverage?: ReturnType<typeof import("./slaClock").reviewedSlaCoverage>;
  incidents: {reference: string; version: number; slaVersion?: number; exceptions?: string;
    timing?: ReturnType<typeof import("./slaClock").slaTiming>}[];
  finance: ReturnType<typeof sumFinancialLedger>;
  cash?: ReturnType<typeof import("./feeReconciliation").reconcileFees>;
  delivery?: {sequence: number; title: string; deliverable: string; stage: string | null; dueOn: string | null; done: boolean; workstreamId?: string}[];
  kpiCoverage?: {compared: number; atTarget: number; total: number};
  roadmap?: {version: number; entries: ValueRoadmap;
    decisions?: import("./engagementWorkspace").AdvisoryInput["decisions"];
    strategicReview?: ReturnType<typeof import("./advisoryReview").clientAdvisoryReview> | null;
    utilization?: ReturnType<typeof import("./advisoryReview").advisoryUtilization>;
  } | null;
  readiness?: {baseline: ReportReadiness; current: ReportReadiness} | null;
  forecastOrdered?: boolean | null;
  forecasts?: ReturnType<typeof import("./engagementMeasurement").forecast> | null;
};

type ValueRoadmap = import("./engagementWorkspace").AdvisoryInput["roadmap"];
type ReportReadiness = {period: string; version: number; score: number | null; coverage: number};
export type ReportSourceRevisions = {
  finance: {reference: string; version: number; financialPeriod?: string}[];
  assignments?: {id: string; updatedAt: string | null}[];
  deliveryApprovedAt?: string;
  provider: Awaited<ReturnType<typeof import("./feeReconciliation").workspaceFees>>["providerSources"];
};
export type ReportSnapshot = ReviewedReportEvidence & {sources?: ReportSourceRevisions};

export function clientReportEvidence(snapshot: ReportSnapshot | null): ReviewedReportEvidence | null {
  if (!snapshot) return null;
  const {measurementVersion, searchEvidence, observations, incidents, slaCoverage, finance, cash, forecasts, forecastOrdered, readiness, delivery, kpiCoverage, roadmap} = snapshot;
  return {measurementVersion, searchEvidence, observations, incidents, slaCoverage, finance, cash, forecasts, forecastOrdered, readiness, delivery, kpiCoverage, roadmap};
}

const dollars = (value: number | null | undefined) => value == null ? "Unavailable" : (value / 100).toLocaleString("en-US", {style: "currency", currency: "USD"});
const percentage = (value: number | null) => value === null ? "Unavailable" : value.toFixed(1) + "%";

export function renderValueReport(report: ValueReportInput, revision: number, reviewed: ReviewedReportEvidence | null) {
  const section = (label: string, copy?: string) =>
    "<section><h2>" + escapeHtml(label) + "</h2><p>" + escapeHtml(copy || "No reviewed evidence recorded.") + "</p></section>";
  const totals = summarizeValue(report);
  const financial = reviewed?.finance;
  const rows = report.kpis.map((row, index) => {
    const comparison = reviewed?.observations?.[index];
    const values = [row.name, row.owner, comparison ? comparison.baseline : row.baseline, row.projected,
      comparison ? comparison.observed : row.observed, row.unit + ((comparison?.basis ?? row.sample?.basis) === "per-unit" ? " per unit" : ""),
      row.attribution, row.observationEvidence?.classification ?? "No observation evidence"];
    return "<tr>" + values.map(value => "<td>" + escapeHtml(String(value ?? "Unknown")) + "</td>").join("") + "</tr>";
  }).join("");
  const cash = reviewed?.cash;
  const monthFinance = financial?.rows.find(row => row.period === report.period);
  const monthValue = monthFinance ? "\nReviewed monthly investment " + dollars(monthFinance.investmentCents) +
    " · Reviewed monthly benefit " + dollars(monthFinance.benefitRecords ? monthFinance.verifiedBenefitCents : null) +
    " · Monthly ROI on reviewed entries " + percentage(monthFinance.roiPercent) : "";
  const monthCash = cash?.cashPeriods.find(row => row.period === report.period);
  const cashCopy = cash ? "\nMonth: " + dollars(monthCash?.receivedCents) + " gross receipts · " + dollars(monthCash?.refundedCents) +
    " refunds · " + dollars(monthCash?.netCents) + " net collections.\nThrough report month: " + dollars(cash.grossCashReceivedCents) +
    " gross receipts · " + dollars(cash.cashRefundedCents) + " refunds · " + dollars(cash.collectedCents) + " net collections." +
    (cash.undatedRefundCents ? "\n" + dollars(cash.undatedRefundCents) + " in provider refunds lack date evidence." : "") +
    (cash.conflictingManualRecords ? "\nSome manual entries conflict with provider receipts." : "") : "";
  const sla = reviewed?.incidents.map(({reference, version, slaVersion, timing, exceptions}) => reference + " (review revision " + version + ")" +
    (slaVersion ? " · Executed SLA revision " + slaVersion : "") + (timing ? " · " + (timing.elapsedCoveredMinutes ?? "Unavailable") +
      " covered minutes as of " + timing.asOf + " · Response " + timing.responseStatus + " · Restoration " + timing.restorationStatus : " · Covered time unavailable") + (exceptions ? " · " + exceptions : ""));
  const slaCoverage = reviewed?.slaCoverage;
  const slaCoverageCopy = slaCoverage
    ? slaCoverage.incidents + " reviewed incidents. " + (["response", "restoration"] as const).map(key => {
      const values = slaCoverage[key];
      return key + " " + values.met + " met · " + values.breached + " breached · " + values.open + " open · " + values.unknown + " unknown";
    }).join("\n") : "";
  const coverage = report.financialCoverage;
  const coverageLabel = (value: string) => value.replace("reviewed-complete", "Reviewed complete");
  const coverageCopy = coverage ? "\nMonth coverage: collections " + coverageLabel(coverage.collections) +
    " · expenses " + coverageLabel(coverage.expenses) + " · benefits " + coverageLabel(coverage.benefits) +
    ". " + coverage.limitations : "\nMonthly accounting coverage was not attested.";
  const readiness = reviewed?.readiness;
  const readinessCopy = readiness ? "\nReadiness baseline " + readiness.baseline.period + " revision " + readiness.baseline.version +
    " · " + (readiness.baseline.score ?? "Unscored") + " · " + readiness.baseline.coverage + "/6 dimensions. Reviewed " +
    readiness.current.period + " revision " + readiness.current.version + " · " + (readiness.current.score ?? "Unscored") +
    " · " + readiness.current.coverage + "/6 dimensions." : "";
  const delivery = reviewed?.delivery?.map(item => item.title + " · " + item.deliverable + " · " +
    (item.done ? "Complete" : "Open") + (item.stage ? " · " + item.stage : "")).join("\n");
  const roadmap = reviewed?.roadmap;
  const roadmapText = roadmap ? [
    ...roadmap.entries.map(item => item.item + " · " + item.status + " · " + item.owner + " · " + item.due),
    ...(roadmap.decisions ?? []).map(item => item.date + " · " + item.decision + " · " + item.owner),
    ...(roadmap.strategicReview?.objectives ?? []).map(item => item.title + " · " + item.status + " · " + item.clientOutcome),
    ...(roadmap.strategicReview?.obligations ?? []).map(item => item.title + " · " + item.due + " · " + item.status),
  ].join("\n") : "";
  const search = reviewed?.searchEvidence;
  const searchCopy = search ? "Published search evidence revision " + search.version +
    " · Search Console clicks " + search.searchConsole.baseline + " to " + search.searchConsole.clicks +
    " · GA4 organic sessions " + (search.ga4?.organicSessions ?? "unavailable") +
    " · Sampled answer mentions " + search.aeo.mentions + "/" + search.aeo.samples + ".\n" : "";
  const coverageKpi = reviewed?.kpiCoverage;
  const forecasts = reviewed?.forecasts ? [
    ...Object.entries(reviewed.forecasts).map(([name, result]) => name + " forecast: " +
      (result.capacityHours ?? "Unavailable") + " hours/month · " + dollars(result.monthlyBenefitCents) + " projected monthly benefit"),
    ...(reviewed.forecastOrdered === false ? ["Scenario results are not ordered from low to high across all measures."] : []),
  ].join("\n") : "";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <title>ATG Consulting | Value Realization Report ${report.period}</title><style>
  body{max-width:850px;margin:2rem auto;padding:0 1rem;font:15px/1.55 system-ui,sans-serif;color:#172438}
  header{border-bottom:4px solid #1458dc} h1{margin:.25rem 0} h2{font-size:1.1rem;margin:1.25rem 0 .25rem} p{white-space:pre-wrap;margin:.1rem 0}
  table{width:100%;border-collapse:collapse} td,th{text-align:left;border:1px solid #c6d0e2;padding:.35rem;overflow-wrap:anywhere}
  .scroll{overflow-x:auto} @media print {body{max-width:none;margin:0;padding:0;font-size:10pt} h2 {break-after:avoid} tr {break-inside:avoid}}
  </style></head><body><header><p>ATG CONSULTING</p><h1>Value Realization Report</h1><p>${report.period} · Published revision ${revision}</p></header>
  ${section("Executive summary", report.summary)}
  ${section("Engagement economics", "Monthly documented benefit " + dollars(totals.realizedCashCents) + " · Monthly documented costs " +
    dollars(report.actualCostCents) + " · Monthly ROI " + percentage(totals.actualRoiPercent) +
    (financial?.investmentRecords ? "\nReviewed cash ledger through this report: " + dollars(financial.investmentCents) +
      " documented investment · " + dollars(financial.benefitRecords ? financial.verifiedBenefitCents : null) +
      " verified attributable benefit · " + percentage(financial.roiPercent) + " cumulative ROI on reviewed entries" : "") + cashCopy + monthValue + coverageCopy +
    (cash ? "\nAccounting coverage is limited to documented source records." : ""))}
  <section><h2>Performance scorecard</h2><div class="scroll"><table><thead><tr><th>KPI</th><th>Owner</th><th>Baseline</th><th>Projected</th><th>Observed</th><th>Unit</th><th>Attribution</th><th>Evidence</th></tr></thead><tbody>${rows}</tbody></table></div>
  ${(reviewed?.observations ?? []).map(row => row ? "<p><strong>" + escapeHtml(row.label + " · " + row.kpiId) + "</strong> · " +
    escapeHtml("Measurement revision " + row.version + " · baseline variance " + (row.baselineVariance ?? "unavailable") +
      " · target variance " + (row.targetVariance ?? "unavailable") + " · forecast variance " + (row.forecastVariance ?? "unavailable")) + "</p>" : "").join("")}
  ${coverageKpi ? "<p>" + coverageKpi.atTarget + " at target · " + coverageKpi.compared + " of " + coverageKpi.total + " observations comparable to target.</p>" : ""}
  <p>Measured recovered capacity ${report.sections?.verifiedCapacityHours ?? "unavailable"}${report.sections?.verifiedCapacityHours != null ? " hours" : ""}.</p></section>
  ${section("Implementation activity", [report.sections?.implementation, delivery].filter(Boolean).join("\n"))}
  ${section("Operational health", (report.sections?.operationalHealth ?? "") + readinessCopy)}
  ${section("SLA performance", [slaCoverageCopy, sla?.join("\n")].filter(Boolean).join("\n"))}
  ${section("Strategic roadmap", [report.sections?.roadmap, roadmapText && ("Advisory revision " + roadmap!.version + "\n" + roadmapText)].filter(Boolean).join("\n"))}
  ${section("Recommendations", report.nextSteps)}
  ${section("Evidence and methodology", searchCopy + (reviewed?.measurementVersion ? "Measurement plan revision " + reviewed.measurementVersion + ".\n" : "") +
    (forecasts ? forecasts + "\n" : "") + (report.sections?.methodology ? report.sections.methodology + "\n" : "") + report.limitations)}
  </body></html>`;
}
