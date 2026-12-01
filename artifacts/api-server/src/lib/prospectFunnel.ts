import { prisma } from "./db";
import { ownerMonth } from "./ownerPeriod";
import { reconcileFees } from "./feeReconciliation";
import { FinancialEntry } from "./financialBenefitLedger";
import { contractBindingFor } from "./engagementContract";
import { SavedEstimate } from "./engagementWorkspace";

const transitions: Record<string, string> = {
  RESEARCHED: "researched", QUALIFIED: "qualified", DRAFT_READY: "draftReady", APPROVED: "approved",
  CONTACTED: "confirmedSent", REPLIED: "reply", BOOKED: "booked", WON: "reviewedWin", LOST: "lost", SUPPRESSED: "suppressed",
};
export async function prospectFunnel(period: string, cohort?: string) {
  const date = new Date((cohort ?? "1970-01") + "-01T00:00:00Z");
  const next = new Date(date);
  next.setUTCMonth(next.getUTCMonth() + 1);
  const all = await prisma.atgProspect.findMany({where: cohort ? {createdAt: {gte: date, lt: next}} : {},
    orderBy: [{createdAt: "desc"}, {id: "asc"}], take: 1001, select: {id: true, businessName: true, createdAt: true}});
  const prospects = all.slice(0, 1000);
  const ids = prospects.map(row => row.id);
  const [audit, intakes] = await Promise.all([
    prisma.auditLog.findMany({where: {entity: "AtgProspect", entityId: {in: ids},
      action: {in: ["ATG_PROSPECT_UPDATE", "ATG_PROSPECT_SUPPRESSED", "ATG_PROSPECT_DRAFT_CREATED"]},
      createdAt: {gte: new Date(period + "-01T00:00:00Z")}}, orderBy: {createdAt: "desc"}, take: 10001}),
    prisma.discoveryIntake.findMany({where: {prospectId: {in: ids}, consentGiven: true},
      select: {id: true, clientId: true, createdAt: true, prospectId: true, reportApprovedAt: true, fitCall: {select: {completedAt: true}}}}),
  ]);
  const proposals = await prisma.discoveryProposal.findMany({where: {discoveryIntakeId: {in: intakes.map(row => row.id)}}});
  const [receipts, ledger] = await Promise.all([
    prisma.quoteInstallment.findMany({where: {proposalId: {in: proposals.map(row => row.id)}, liveMode: true}, include: {refundEvents: true}}),
    prisma.engagementRevision.findMany({where: {workspace: {in: intakes.map(row => row.id)}, kind: "financial", status: "published"},
      distinct: ["workspace", "clientId", "period"], orderBy: {version: "desc"}}),
  ]);
  const rows = new Map(prospects.map(row => [row.id, {...row, stages: new Set<string>(), netCashCents: null as number | null}]));
  const inMonth = (stamp: Date | null | undefined) => stamp && ownerMonth(stamp) === period;
  for (const row of rows.values()) if (inMonth(row.createdAt)) row.stages.add("created");
  for (const event of audit.slice(0, 10000)) {
    if (!inMonth(event.createdAt)) continue;
    const row = event.entityId && rows.get(event.entityId);
    if (!row) continue;
    const info = JSON.parse(event.meta) as {from?: string; to?: string; outboundMessageId?: string; replyDisposition?: string};
    const stage = event.action === "ATG_PROSPECT_SUPPRESSED" ? "suppressed" :
      event.action === "ATG_PROSPECT_DRAFT_CREATED" ? "draftReady" : transitions[info.to ?? ""];
    if (stage && info.from !== info.to && (!["confirmedSent", "reply"].includes(stage) || info.outboundMessageId)) row.stages.add(stage);
    if (stage === "reply" && info.outboundMessageId && info.replyDisposition === "positive") row.stages.add("positiveReply");
  }
  for (const intake of intakes) {
    const row = rows.get(intake.prospectId!);
    if (!row) continue;
    if (inMonth(intake.createdAt)) row.stages.add("intake");
    if (inMonth(intake.fitCall?.completedAt)) row.stages.add("heldFitCall");
    if (inMonth(intake.reportApprovedAt)) row.stages.add("assessment");
    const proposal = proposals.find(item => item.discoveryIntakeId === intake.id);
    if (!proposal) continue;
    if (inMonth(proposal.approvedAt)) row.stages.add("proposal");
    if (inMonth(proposal.acceptedAt)) row.stages.add("accepted");
    if (!intake.clientId) continue;
    const entries = ledger.filter(item => item.workspace === intake.id && item.clientId === intake.clientId)
      .map(item => FinancialEntry.parse(JSON.parse(item.content)));
    const reconciliation = reconcileFees(null, entries,
      receipts.filter(item => item.proposalId === proposal.id && item.clientId === intake.clientId), period);
    const cash = reconciliation.cashPeriods.find(item => item.period === period);
    if (cash) {
      row.stages.add("cashRecorded");
      row.netCashCents = (row.netCashCents ?? 0) + cash.netCents;
    }
    if (inMonth(proposal.acceptedAt)) {
      const scope = {clientId: intake.clientId, workspace: intake.id};
      const binding = await contractBindingFor(prisma, scope, proposal.id);
      const estimate = binding?.estimateVersion && await prisma.engagementRevision.findFirst({
        where: {...scope, kind: "estimate", period: "", version: binding.estimateVersion}});
      if (estimate && SavedEstimate.parse(JSON.parse(estimate.content)).input.engagement !== "project") row.stages.add("recurringAccepted");
    }
  }
  const totals: Record<string, number> = {};
  for (const row of rows.values()) for (const stage of row.stages) totals[stage] = (totals[stage] ?? 0) + 1;
  return {period, cohort: cohort ?? null, cohortSize: prospects.length, limited: all.length > 1000 || audit.length > 10000, totals,
    rows: [...rows.values()].filter(row => row.stages.size).map(row => ({...row, stages: [...row.stages]}))};
}
