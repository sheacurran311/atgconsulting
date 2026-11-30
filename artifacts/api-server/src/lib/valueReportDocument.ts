import { escapeHtml } from "./html";
import { summarizeValue, type ValueReportInput } from "./engagementWorkspace";
import type { sumFinancialLedger } from "./financialBenefitLedger";

export type ReviewedReportEvidence = {
  measurementVersion: number | null;
  observations?: ReturnType<typeof import("./observationReview").reviewObservation>[];
  incidents: {reference: string; version: number; slaVersion?: number;
    timing?: ReturnType<typeof import("./slaClock").slaTiming>}[];
  finance: ReturnType<typeof sumFinancialLedger>;
  cash?: ReturnType<typeof import("./feeReconciliation").reconcileFees>;
  readiness?: {baseline: ReportReadiness; current: ReportReadiness} | null;
  forecasts?: ReturnType<typeof import("./engagementMeasurement").forecast> | null;
};

type ReportReadiness = {period: string; version: number; score: number | null; coverage: number};
export type ReportSourceRevisions = {
  finance: {reference: string; version: number}[];
  provider: Awaited<ReturnType<typeof import("./feeReconciliation").workspaceFees>>["providerSources"];
};
export type ReportSnapshot = ReviewedReportEvidence & {sources?: ReportSourceRevisions};

export function clientReportEvidence(snapshot: ReportSnapshot | null): ReviewedReportEvidence | null {
  if (!snapshot) return null;
  const {measurementVersion, observations, incidents, finance, cash, forecasts, readiness} = snapshot;
  return {measurementVersion, observations, incidents, finance, cash, forecasts, readiness};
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
  const sla = reviewed?.incidents.map(({reference, version, slaVersion, timing}) => reference + " (review revision " + version + ")" +
    (slaVersion ? " · Executed SLA revision " + slaVersion : "") + (timing ? " · " + (timing.elapsedCoveredMinutes ?? "Unavailable") +
      " covered minutes as of " + timing.asOf + " · Response " + timing.responseStatus + " · Restoration " + timing.restorationStatus : " · Covered time unavailable"));
  const readiness = reviewed?.readiness;
  const readinessCopy = readiness ? "\nReadiness baseline " + readiness.baseline.period + " revision " + readiness.baseline.version +
    " · " + (readiness.baseline.score ?? "Unscored") + " · " + readiness.baseline.coverage + "/6 dimensions. Reviewed " +
    readiness.current.period + " revision " + readiness.current.version + " · " + (readiness.current.score ?? "Unscored") +
    " · " + readiness.current.coverage + "/6 dimensions." : "";
  const forecasts = reviewed?.forecasts ? Object.entries(reviewed.forecasts).map(([name, result]) => name + " forecast: " +
    (result.capacityHours ?? "Unavailable") + " hours/month · " + dollars(result.monthlyBenefitCents) + " projected monthly benefit").join("\n") : "";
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
      " verified attributable benefit · " + percentage(financial.roiPercent) + " cumulative ROI on reviewed entries" : "") + cashCopy + monthValue +
    (cash ? "\nAccounting coverage is limited to documented source records." : ""))}
  <section><h2>Performance scorecard</h2><div class="scroll"><table><thead><tr><th>KPI</th><th>Owner</th><th>Baseline</th><th>Projected</th><th>Observed</th><th>Unit</th><th>Attribution</th><th>Evidence</th></tr></thead><tbody>${rows}</tbody></table></div>
  ${(reviewed?.observations ?? []).map(row=>row ? section(row.label+" · "+row.kpiId,
    "Measurement revision "+row.version+" · baseline variance "+(row.baselineVariance ?? "unavailable")+" · target variance "+(row.targetVariance ?? "unavailable")+" · forecast variance "+(row.forecastVariance ?? "unavailable")) : "").join("")}
  <p>Measured recovered capacity ${report.sections?.verifiedCapacityHours ?? "unavailable"}${report.sections?.verifiedCapacityHours != null ? " hours" : ""}.</p></section>
  ${section("Implementation activity", report.sections?.implementation)}
  ${section("Operational health", (report.sections?.operationalHealth ?? "") + readinessCopy)}
  ${section("SLA performance", sla?.join("\n"))}
  ${section("Strategic roadmap", report.sections?.roadmap)}
  ${section("Recommendations", report.nextSteps)}
  ${section("Evidence and methodology", (reviewed?.measurementVersion ? "Measurement plan revision " + reviewed.measurementVersion + ".\n" : "") +
    (forecasts ? forecasts + "\n" : "") + (report.sections?.methodology ? report.sections.methodology + "\n" : "") + report.limitations)}
  </body></html>`;
}
