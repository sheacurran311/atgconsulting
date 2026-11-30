import type { ownerPeriod } from "../../../../api-server/src/lib/ownerPeriod";
import { usd } from "@/lib/engagementWorkspace";

export type OwnerPeriodData = ReturnType<typeof ownerPeriod>;

export function OwnerPeriod({data}: {data: OwnerPeriodData}) {
  const {totals, rows, period, unlinkedProviderRecords} = data;
  return <section className="space-y-3" aria-label="Period economics">
    <h3 className="font-semibold">Period economics · {period}</h3>
    <p className="text-sm">Provider activity uses UTC dates. The first month of an estimate uses its acceptance month. Contribution uses engagements with both collections and recorded delivery costs.</p>
    <dl className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{([
      ["Quoted value created this month", totals.quotedCents], ["New accepted contract value", totals.contractedCents],
      ["Modeled recurring fees", totals.recurringFeeCents], ["Documented invoices", totals.invoiceCents],
      ["Manual invoice balance through month end", totals.openManualInvoiceCents], ["Gross receipts", totals.receivedCents],
      ["Refunds and credits", totals.refundsCents], ["Reconciled net collections", totals.netCashCents],
      ["Actual delivery cost", totals.actualCostCents], ["Documented contribution", totals.contributionCents],
    ] as const).map(([label, value]) => <div key={label}><dt className="text-sm font-medium">{label}</dt><dd>{usd(value)}</dd></div>)}</dl>
    {!!totals.undatedRefundCents && <p className="text-sm">{usd(totals.undatedRefundCents)} of recorded refunds lack verified dates for monthly reporting.</p>}
    {!!unlinkedProviderRecords && <p className="text-sm">{unlinkedProviderRecords} provider records fall outside the matched proposal and client coverage.</p>}
    <p className="text-sm">Authorized benchmark coverage · {data.benchmark.sampleSize} clients.
      {data.benchmark.averageHours === null ? " Averages require evidence from at least three clients." :
        " Average per client " + usd(data.benchmark.averageCostCents) + " · " + data.benchmark.averageHours.toFixed(1) + " recorded hours."}</p>
    {!rows.length && <p className="text-sm">No records contribute to this reporting month.</p>}
    {rows.map(row => <details key={JSON.stringify([row.clientId, row.workspace])} className="min-w-0 rounded border border-canvas-border p-3 text-sm">
      <summary className="cursor-pointer break-words">Engagement {row.workspace} · Net collections {usd(row.netCashCents)}</summary>
      <a className="underline" href={"/admin/clients/" + encodeURIComponent(row.clientId) + "/engagement"}>Open client engagement</a>
      <p>Delivery hours {row.recordedHours ?? "Unavailable"} recorded / {row.plannedHours ?? "Unavailable"} modeled.</p>
      <p>Delivery costs {usd(row.actualCostCents)} actual / {usd(row.plannedCostCents)} modeled.</p>
      <p>Contribution {usd(row.contributionCents)} · Margin {row.marginPercent === null ? "Unavailable" : row.marginPercent.toFixed(1) + "%"}</p>
      <p>Invoiced {usd(row.invoiceCents)} · Open manual balances {usd(row.openManualInvoiceCents)} · Refunds {usd(row.refundsCents)}</p>
      <p>{row.matchedRecords} matched receipts through period close · {row.conflictingRecords} amount conflicts.</p>
      <ul className="list-disc break-words pl-5">
        {row.sources.ledger.map(item => <li key={item.reference}>{item.title} · {item.reference} v{item.revision} · {item.sourceRecord} · {usd(item.amountCents)}</li>)}
        {row.sources.provider.map(item => <li key={item.id}>Provider installment {item.id}{item.invoiceId && " · " + item.invoiceId}
          {item.receivedOn && " · receipt " + item.receivedOn.slice(0, 10) + " · " + usd(item.amountCents)}
          {item.refunds.map(refund => <span className="block" key={refund.on + refund.amountCents}>Refund {refund.on.slice(0, 10)} · {usd(refund.amountCents)}</span>)}</li>)}
      </ul>
    </details>)}
  </section>;
}
