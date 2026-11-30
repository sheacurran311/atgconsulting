import { actualDeliveryCosts, reconcileFees } from "./feeReconciliation";
import { FinancialEntry, normalizeFinancialReference, type FinancialEntryInput } from "./financialBenefitLedger";
import { cents, savedQuote } from "./customQuote";
import type { priceEngagement } from "./engagementWorkspace";

type Proposal = {id: string; discoveryIntakeId: string; investment: string; createdAt: Date; acceptedAt: Date | null};
type Installment = Parameters<typeof reconcileFees>[2][number] & {clientId: string; proposalId: string};
type Revision = {clientId: string; workspace: string; version: number; content: string};
type Pricing = ReturnType<typeof priceEngagement>;
export const ownerMonth = (date: Date) => date.toISOString().slice(0, 7);

export function ownerPeriod(period: string, proposals: Proposal[], clients: Map<string, string | null>, revisions: Revision[],
  installments: Installment[], estimates: Map<string, Pricing>) {
  const key = (clientId: string, workspace: string) => JSON.stringify([clientId, workspace]);
  const groups = new Map<string, {clientId: string; workspace: string; proposal?: Proposal; records: (FinancialEntryInput & {revision: number})[]; receipts: Installment[]}>();
  const group = (clientId: string, workspace: string) => {
    const id = key(clientId, workspace);
    let value = groups.get(id);
    if (!value) {
      value = {clientId, workspace, records: [], receipts: []};
      groups.set(id, value);
    }
    return value;
  };
  const byProposal = new Map<string, ReturnType<typeof group>>();
  for (const proposal of proposals) {
    const clientId = clients.get(proposal.discoveryIntakeId);
    if (!clientId) continue;
    const value = group(clientId, proposal.discoveryIntakeId);
    value.proposal = proposal;
    byProposal.set(proposal.id, value);
  }
  for (const row of revisions) group(row.clientId, row.workspace).records.push({...FinancialEntry.parse(JSON.parse(row.content)), revision: row.version});
  let unlinkedProviderRecords = 0;
  for (const receipt of installments) {
    const scope = byProposal.get(receipt.proposalId);
    if (scope?.clientId === receipt.clientId) scope.receipts.push(receipt);
    else unlinkedProviderRecords++;
  }
  const rows = [...groups.values()].flatMap(({clientId, workspace, proposal, records, receipts}) => {
    const quote = proposal && savedQuote(proposal.investment);
    const quoteCents = quote ? quote.workstreams.reduce((sum, row) => sum + cents(row.amount), 0) : null;
    const acceptanceMonth = proposal?.acceptedAt ? ownerMonth(proposal.acceptedAt) : null;
    const pricing = proposal ? estimates.get(proposal.id) : undefined;
    const index = (month: string) => Number(month.slice(0, 4)) * 12 + Number(month.slice(5));
    const monthOffset = acceptanceMonth ? index(period) - index(acceptanceMonth) : -1;
    const setup = monthOffset === 0 ? pricing?.setup : undefined;
    const recurring = pricing && monthOffset >= 0 && monthOffset < pricing.termMonths ? pricing.monthly : undefined;
    const reconciliation = reconcileFees(acceptanceMonth && acceptanceMonth <= period ? quoteCents : null, records, receipts, period);
    const cash = reconciliation.cashPeriods.find(item => item.period === period);
    const delivery = actualDeliveryCosts(records, reconciliation).find(item => item.period === period);
    const monthly = records.filter(item => item.financialPeriod === period);
    const invoicedProvider = receipts.filter(item => item.invoiceId && item.paidAt && ownerMonth(item.paidAt) === period);
    const invoicedManual = monthly.filter(item => item.category === "engagement-invoice" &&
      !(normalizeFinancialReference(item.sourceSystem) === "stripe" &&
        receipts.some(receipt => receipt.invoiceId && receipt.paidAt && normalizeFinancialReference(receipt.invoiceId) === normalizeFinancialReference(item.sourceRecord))));
    const amount = (measure: "includedHours" | "costCents") => setup || recurring ? (setup?.[measure] ?? 0) + (recurring?.[measure] ?? 0) : null;
    const hours = delivery?.sources.flatMap(item => item.delivery?.hours == null ? [] : [item.delivery.hours]) ?? [];
    const recordedHours = hours.length ? hours.reduce((sum, value) => sum + value, 0) : null;
    const recordedSources = monthly.filter(item => ["engagement-invoice", "engagement-payment", "delivery-cost"].includes(item.category));
    const providerSources = receipts.filter(item => (item.paidAt && ownerMonth(item.paidAt) === period) ||
      item.refundEvents?.some(event => ownerMonth(event.occurredAt) === period));
    const quotedThisMonth = proposal && ownerMonth(proposal.createdAt) === period ? quoteCents : null;
    const contractedThisMonth = acceptanceMonth === period ? quoteCents : null;
    if (!cash && !recordedSources.length && !recurring && !setup && quotedThisMonth === null && contractedThisMonth === null &&
        reconciliation.manualInvoiceBalanceCents === null && !reconciliation.undatedRefundCents) return [];
    return [{
      clientId, workspace, proposalId: proposal?.id ?? null, quotedCents: quotedThisMonth, contractedCents: contractedThisMonth,
      recurringFeeCents: recurring?.feeCents ?? null, plannedHours: amount("includedHours"), plannedCostCents: amount("costCents"), recordedHours,
      invoiceCents: invoicedProvider.length || invoicedManual.length ?
        invoicedProvider.reduce((sum, item) => sum + item.amountCents, 0) + invoicedManual.reduce((sum, item) => sum + item.grossCents, 0) : null,
      openManualInvoiceCents: reconciliation.manualInvoiceBalanceCents, receivedCents: cash?.receivedCents ?? null,
      refundsCents: cash?.refundedCents ?? null, netCashCents: cash?.netCents ?? null, undatedRefundCents: reconciliation.undatedRefundCents,
      matchedRecords: reconciliation.matchedRecords, conflictingRecords: reconciliation.conflictingManualRecords,
      actualCostCents: delivery?.costCents ?? null, contributionCents: delivery?.contributionCents ?? null,
      marginPercent: delivery?.marginPercent ?? null,
      sources: {
        ledger: recordedSources.map(item => ({title: item.title, reference: item.reference, revision: item.revision, amountCents: item.grossCents,
          category: item.category, sourceRecord: item.sourceRecord})),
        provider: providerSources.map(item => ({id: item.id, invoiceId: item.invoiceId, amountCents: item.amountCents, receivedOn: item.paidAt?.toISOString(),
          refunds: item.refundEvents?.filter(event => ownerMonth(event.occurredAt) === period).map(event =>
            ({on: event.occurredAt.toISOString(), amountCents: event.cumulativeCents - event.priorCents})) ?? []})),
      },
    }];
  });
  const benchmarkClients = new Map<string, {costCents: number; hours: number}>();
  for (const {clientId, records} of groups.values()) {
    const authorized = records.filter(row => row.category === "delivery-cost" && row.financialPeriod === period &&
      row.delivery?.benchmarkApprovalReference && row.delivery.hours !== null && row.grossCents >= 0);
    if (!authorized.length) continue;
    const sample = benchmarkClients.get(clientId) ?? {costCents: 0, hours: 0};
    for (const row of authorized) {
      sample.costCents += row.grossCents;
      sample.hours += row.delivery!.hours!;
    }
    benchmarkClients.set(clientId, sample);
  }
  const samples = [...benchmarkClients.values()];
  const benchmark = {sampleSize: samples.length, averageCostCents: samples.length >= 3 ?
    Math.round(samples.reduce((sum, item) => sum + item.costCents, 0) / samples.length) : null,
    averageHours: samples.length >= 3 ? samples.reduce((sum, item) => sum + item.hours, 0) / samples.length : null};
  const sum = (name: "quotedCents" | "contractedCents" | "recurringFeeCents" | "plannedHours" | "recordedHours" | "invoiceCents" |
    "openManualInvoiceCents" | "receivedCents" | "refundsCents" | "netCashCents" | "actualCostCents" | "contributionCents" | "undatedRefundCents") => {
    const defined = rows.flatMap(row => row[name] === null ? [] : [row[name]]);
    return defined.length ? defined.reduce((total, value) => total + value, 0) : null;
  };
  return {
    period, rows, unlinkedProviderRecords, benchmark,
    totals: {
      quotedCents: sum("quotedCents"), contractedCents: sum("contractedCents"), recurringFeeCents: sum("recurringFeeCents"),
      plannedHours: sum("plannedHours"), recordedHours: sum("recordedHours"), invoiceCents: sum("invoiceCents"),
      openManualInvoiceCents: sum("openManualInvoiceCents"), receivedCents: sum("receivedCents"), refundsCents: sum("refundsCents"),
      netCashCents: sum("netCashCents"), actualCostCents: sum("actualCostCents"), contributionCents: sum("contributionCents"),
      undatedRefundCents: sum("undatedRefundCents"),
    },
  };
}
