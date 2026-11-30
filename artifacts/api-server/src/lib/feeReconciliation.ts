import { normalizeFinancialReference, type FinancialEntryInput } from "./financialBenefitLedger";
import { cents, savedQuote } from "./customQuote";
import type { Prisma } from "@prisma/client";

type Refund = {occurredAt: Date; priorCents: number; cumulativeCents: number};
type Receipt = {id: string; sessionId: string | null; invoiceId: string | null; amountCents: number;
  refundedCents: number; paidAt: Date | null; liveMode: boolean; refundEvents?: Refund[]};

export type FeePeriod = {period: string; receivedCents: number; refundedCents: number; netCents: number; records: number};
const utcMonth = (date: Date) => date.toISOString().slice(0, 7);

export function reconcileFees(contracted: number | null, entries: FinancialEntryInput[], receipts: Receipt[], through?: string) {
  const live = receipts.filter(row => row.liveMode);
  const paid = live.filter(row => row.paidAt !== null);
  const included = paid.filter(row => !through || utcMonth(row.paidAt!) <= through);
  const invoices = live.filter(row => row.invoiceId && (!through || included.includes(row)));
  const match = (entry: FinancialEntryInput) => paid.find(row => row.id === entry.paymentLink ||
    (normalizeFinancialReference(entry.sourceSystem) === "stripe" && [row.id, row.invoiceId, row.sessionId]
      .some(reference => reference && normalizeFinancialReference(reference) === normalizeFinancialReference(entry.sourceRecord))));
  const manual = entries.filter(row => row.category === "engagement-payment" && (!through || row.financialPeriod <= through));
  const byMonth = new Map<string, FeePeriod>();
  const addCash = (period: string, received: number, refunded: number) => {
    const row = byMonth.get(period) ?? {period, receivedCents: 0, refundedCents: 0, netCents: 0, records: 0};
    row.receivedCents += received;
    row.refundedCents += refunded;
    row.netCents += received - refunded;
    row.records++;
    byMonth.set(period, row);
  };
  let stripeGross = 0;
  let undatedRefunds = 0;
  let providerRefunds = 0;
  for (const receipt of included) {
    stripeGross += receipt.amountCents;
    addCash(utcMonth(receipt.paidAt!), receipt.amountCents, 0);
    const seen = new Set<string>();
    let documented = 0;
    let next = 0;
    const ordered = [...(receipt.refundEvents ?? [])].sort((a, b) => a.priorCents - b.priorCents);
    for (const refund of ordered) {
      const key = JSON.stringify([refund.priorCents, refund.cumulativeCents]);
      if (seen.has(key)) continue;
      seen.add(key);
      if (refund.priorCents < next || refund.cumulativeCents > receipt.refundedCents) continue;
      next = refund.cumulativeCents;
      const delta = refund.cumulativeCents - refund.priorCents;
      documented += delta;
      const period = utcMonth(refund.occurredAt);
      if (through && period > through) continue;
      providerRefunds += delta;
      addCash(period, 0, delta);
    }
    undatedRefunds += receipt.refundedCents - documented;
  }
  const refunds = providerRefunds + (through ? 0 : undatedRefunds);
  const matched = manual.map(entry => ({entry, receipt: match(entry)}));
  const conflicts = matched.filter(({entry, receipt}) => receipt && receipt.amountCents !== entry.grossCents);
  const unmatched = matched.filter(({receipt}) => !receipt).map(({entry}) => entry);
  let manualNet = 0;
  for (const entry of unmatched) {
    manualNet += entry.grossCents;
    addCash(entry.financialPeriod, Math.max(0, entry.grossCents), Math.max(0, -entry.grossCents));
  }
  const manualInvoices = entries.filter(row => row.category === "engagement-invoice" && (!through || row.financialPeriod <= through));
  const invoiceApplications = new Map<string, number>();
  for (const payment of unmatched) {
    if (payment.paymentInvoice) invoiceApplications.set(payment.paymentInvoice,
      (invoiceApplications.get(payment.paymentInvoice) ?? 0) + payment.grossCents);
  }
  const manualInvoiceCents = manualInvoices.reduce((sum, row) => sum + row.grossCents, 0);
  const manualInvoiceBalanceCents = manualInvoices.reduce((sum, row) =>
    sum + Math.max(0, row.grossCents - Math.max(0, invoiceApplications.get(row.reference) ?? 0)), 0);
  const cash = included.length || unmatched.length ? stripeGross - refunds + manualNet : null;
  const cashPeriods = [...byMonth.values()].sort((a, b) => a.period.localeCompare(b.period));
  return {
    contractedCents: contracted, documentedInvoiceCents: invoices.length ? invoices.reduce((sum, row) => sum + row.amountCents, 0) : null,
    documentedInvoiceBalanceCents: invoices.length ? invoices.reduce((sum, row) => sum + (row.paidAt ? 0 : row.amountCents), 0) : null,
    manualInvoiceCents: manualInvoices.length ? manualInvoiceCents : null,
    manualInvoiceBalanceCents: manualInvoices.length ? manualInvoiceBalanceCents : null,
    manualInvoiceRecords: manualInvoices.length,
    stripeGrossCents: included.length ? stripeGross : null, refundedCents: included.length ? refunds : null,
    grossCashReceivedCents: cash === null ? null : cashPeriods.reduce((sum, row) => sum + row.receivedCents, 0),
    cashRefundedCents: cash === null ? null : cashPeriods.reduce((sum, row) => sum + row.refundedCents, 0) + (through ? 0 : undatedRefunds),
    undatedRefundCents: undatedRefunds, manualNetCents: unmatched.length ? manualNet : null,
    collectedCents: cash, contractedLessCollectedCents: contracted === null || cash === null ? null : contracted - cash,
    matchedRecords: manual.length - unmatched.length - conflicts.length, unmatchedManualRecords: unmatched.length,
    conflictingManualRecords: conflicts.length,
    providerRecords: included.length, cashPeriods,
  };
}

export async function workspaceFees(db: Pick<Prisma.TransactionClient, "discoveryProposal" | "quoteInstallment">,
  scope: {clientId: string; workspace: string}, entries: FinancialEntryInput[], through?: string) {
  const proposal = await db.discoveryProposal.findUnique({where: {discoveryIntakeId: scope.workspace}});
  const quote = proposal?.acceptedAt ? savedQuote(proposal.investment) : null;
  const receipts = proposal ? await db.quoteInstallment.findMany({
    where: {clientId: scope.clientId, proposalId: proposal.id, liveMode: true}, include: {refundEvents: true},
  }) : [];
  const reconciliation = reconcileFees(quote ? quote.workstreams.reduce((sum, row) => sum + cents(row.amount), 0) : null, entries, receipts, through);
  return {reconciliation, providerSources: receipts.filter(row => row.paidAt && (!through || utcMonth(row.paidAt) <= through)).map(row => ({
    installmentId: row.id, amountCents: row.amountCents, receivedAt: row.paidAt!.toISOString(), refundEventIds: row.refundEvents
      .filter(event => !through || utcMonth(event.occurredAt) <= through).map(event => event.providerEventId).sort(),
  }))};
}

export function actualDeliveryCosts(entries: FinancialEntryInput[], reconciliation: ReturnType<typeof reconcileFees>) {
  const costs = entries.filter(entry => entry.category === "delivery-cost");
  const periods = new Set([...costs.map(entry => entry.financialPeriod), ...reconciliation.cashPeriods.map(entry => entry.period)]);
  return [...periods].sort((a, b) => b.localeCompare(a)).map(period => {
    const rows = costs.filter(row => row.financialPeriod === period);
    const sources = rows.map(({reference, title, sourceSystem, sourceRecord, workstream, grossCents, delivery}) =>
      ({reference, title, sourceSystem, sourceRecord, workstream, grossCents, delivery}));
    const costCents = rows.length ? rows.reduce((sum, row) => sum + row.grossCents, 0) : null;
    const cash = reconciliation.cashPeriods.find(row => row.period === period)?.netCents ?? null;
    const contributionCents = cash !== null && costCents !== null ? cash - costCents : null;
    return {period, sources, costCents, collectedCents: cash, contributionCents,
      marginPercent: contributionCents !== null && cash !== null && cash > 0 ? contributionCents / cash * 100 : null};
  });
}
