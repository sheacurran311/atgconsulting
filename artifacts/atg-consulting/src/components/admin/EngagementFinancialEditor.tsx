import { usd, type FinancialEntryInput } from "@/lib/engagementWorkspace";
import { card, formGrid, NumericField, SelectField, TextField } from "./EngagementFields";

export function newFinancialEntry(reference: string, period: string): FinancialEntryInput {
  return {reference, financialPeriod: period, title: "", workstream: "", category: "expense-reduction", grossCents: 0,
    incrementalCents: 0, incrementalCostRecord: "", attributableCents: 0, attributionMethod: "",
    attributionConfidence: "low", comparability: "", sourceSystem: "", sourceRecord: "", evidenceClass: "Document verified",
    capturedOn: "", evidenceMethod: "", permissions: "", limitations: "", adjustmentReason: ""};
}

export type FinancialSources = {
  provider: {installmentId: string; amountCents: number; receivedAt: string}[];
  reviewed: Pick<FinancialEntryInput, "reference" | "title" | "category" | "financialPeriod">[];
};

export function EngagementFinancialEditor({entry, onChange, existing, sources}: {
  entry: FinancialEntryInput; onChange: (next: FinancialEntryInput) => void; existing: boolean; sources?: FinancialSources;
}) {
  const assign = (change: Partial<FinancialEntryInput>) => onChange({...entry, ...change});
  const cost = ["engagement-payment", "engagement-invoice", "delivery-cost", "operating-expense"].includes(entry.category);
  return <div className={card}>
    <p className="text-sm">Record verified payments, incremental expenses, and attributable benefits. Use stable evidence IDs across the engagement. Keep supporting documents in their authorized systems.</p>
    <div className={formGrid}>
      <TextField label="Entry title" value={entry.title} onChange={title => assign({title})} />
      <TextField label="Workstream" value={entry.workstream} onChange={workstream => assign({workstream})} />
      {existing ? <p className="text-sm">Source · {entry.sourceSystem} · {entry.sourceRecord}<br />Period · {entry.financialPeriod} · {entry.category}</p> : <>
        <SelectField label="Entry category" value={entry.category} onChange={category => assign({category, incrementalCents: 0, incrementalCostRecord: "",
          attributableCents: ["engagement-payment", "engagement-invoice", "delivery-cost", "operating-expense"].includes(category) ? entry.grossCents : 0,
          paymentLink: undefined, paymentInvoice: undefined, reversalOf: undefined,
          delivery: category === "delivery-cost" ? {kind: "implementation", hours: null} : undefined})}
          choices={[{value: "engagement-payment", label: "Actual engagement payment"}, {value: "engagement-invoice", label: "Manual engagement invoice"}, {value: "operating-expense", label: "Incremental operating expense"}, {value: "delivery-cost", label: "Internal ATG delivery cost"},
            {value: "expense-reduction", label: "Expense reduction"}, {value: "incremental-revenue", label: "Observed incremental revenue"}]} />
        <TextField label="Financial period" type="month" value={entry.financialPeriod} onChange={financialPeriod => assign({financialPeriod})} />
        <TextField label="Source system" value={entry.sourceSystem} onChange={sourceSystem => assign({sourceSystem})} />
        <TextField label="Source account or ledger namespace (optional)" value={entry.sourceAccount ?? ""} onChange={sourceAccount => assign({sourceAccount: sourceAccount.trim() ? sourceAccount : undefined})} />
        <TextField label="Stable source record ID" value={entry.sourceRecord} onChange={sourceRecord => assign({sourceRecord})} />
      </>}
      <TextField label="Financial event date" type="date" value={entry.eventOn ?? ""} onChange={eventOn => assign({eventOn: eventOn || undefined})}/>
      {entry.category === "engagement-payment" && <>
        <SelectField label="Matching provider receipt" value={entry.paymentLink ?? ""}
          onChange={id => assign({paymentLink: id || undefined, paymentInvoice: id ? undefined : entry.paymentInvoice})}
          choices={[{value: "", label: "No provider match"}, ...(sources?.provider ?? []).map(receipt =>
            ({value: receipt.installmentId, label: usd(receipt.amountCents) + " received " + receipt.receivedAt.slice(0, 10) + " · " + receipt.installmentId}))]}/>
        {!entry.paymentLink && <SelectField label="Apply payment to manual invoice" value={entry.paymentInvoice ?? ""}
          onChange={reference => assign({paymentInvoice: reference || undefined})}
          choices={[{value: "", label: "Unallocated payment"}, ...(sources?.reviewed ?? []).filter(row => row.category === "engagement-invoice")
            .map(row => ({value: row.reference, label: row.reference + " · " + row.title}))]}/>}
      </>}
      {entry.grossCents < 0 && <SelectField label="Reverses reviewed financial entry" value={entry.reversalOf ?? ""}
        onChange={reference => assign({reversalOf: reference || undefined})}
        choices={[{value: "", label: "Independent adjustment"}, ...(sources?.reviewed ?? [])
          .filter(row => row.category === entry.category && row.reference !== entry.reference)
          .map(row => ({value: row.reference, label: row.reference + " · " + row.title}))]}/>}
      {entry.delivery && <>
        <SelectField label="Delivery cost category" value={entry.delivery.kind}
          choices={ (["implementation", "advisory", "support", "monitoring", "pass-through", "other"] as const).map(value => ({value, label: value}))}
          onChange={kind => assign({delivery: {...entry.delivery!, kind}})}/>
        <TextField label="Written permission for de-identified benchmarking (optional)" value={entry.delivery.benchmarkApprovalReference ?? ""}
          onChange={reference => assign({delivery: {...entry.delivery!, benchmarkApprovalReference: reference.trim() || undefined}})}/>
        <NumericField label="Actual delivery hours" value={entry.delivery.hours} onChange={hours => assign({delivery: {...entry.delivery!, hours}})}/>
      </>}
      <NumericField label="Documented gross financial change (USD)" min={-1e9} currency value={entry.grossCents}
        onChange={grossCents => assign({grossCents: grossCents ?? 0, ...(cost ? {attributableCents: grossCents ?? 0} : {})})} />
      {entry.category === "incremental-revenue" && <>
        <NumericField label="Direct costs associated with this revenue (USD)" min={-1e9} currency value={entry.incrementalCents}
          onChange={incrementalCents => assign({incrementalCents: incrementalCents ?? 0})} />
        <TextField label="Evidence ID for direct costs" value={entry.incrementalCostRecord} onChange={incrementalCostRecord => assign({incrementalCostRecord})} />
      </>}
      {!cost && <>
        <NumericField label="Verified attributable financial benefit (USD)" min={-1e9} currency value={entry.attributableCents}
          onChange={attributableCents => assign({attributableCents: attributableCents ?? 0})} />
        <SelectField label="Attribution confidence" value={entry.attributionConfidence} onChange={attributionConfidence => assign({attributionConfidence})}
          choices={[{value: "low", label: "Low · observed only"}, {value: "medium", label: "Medium"}, {value: "high", label: "High"}]} />
      </>}
      <SelectField label="Evidence classification" value={entry.evidenceClass} onChange={evidenceClass => assign({evidenceClass})}
        choices={[{value: "Document verified", label: "Document verified"}, {value: "System verified", label: "System verified"}]} />
      <TextField label="Evidence capture date" type="date" value={entry.capturedOn} onChange={capturedOn => assign({capturedOn})} />
      {(["evidenceMethod", "permissions", "attributionMethod", "comparability", "limitations", "adjustmentReason"] as const).map((key, index) =>
        <TextField key={key} label={["Collection method", "Evidence permissions", "Attribution or payment verification method",
          "Comparability and confounders", "Known limitations", "Reason for correction or reversal"][index]}
          value={entry[key]} multiline onChange={value => assign({[key]: value})} />)}
    </div>
  </div>;
}
