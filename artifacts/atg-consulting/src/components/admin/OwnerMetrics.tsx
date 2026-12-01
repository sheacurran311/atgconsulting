import { useState } from "react";
import { adminJson } from "@/lib/adminWork";
import { usd } from "@/lib/engagementWorkspace";
import { OwnerPeriod, type OwnerPeriodData } from "./OwnerPeriod";
import { card, formGrid, NumericField, TextField } from "./EngagementFields";

type Metrics = {
  advisoryPortfolio?: {clientId: string; workspace: string; company: string | null; title: string; version: number; period: string;
    utilization: {allocatedHours: number; includedHours: number; pendingHours: number | null; approvedAdditionalHours: number | null};
    outcomes: number | null; atRisk: number | null; renewal: {reviewOn: string; status: string} | null}[];
  completeAdvisoryCoverage?: boolean;
  asOf: string; completeProposalCoverage: boolean; pipeline: Record<string, number>;
  funnel: {completedIntakes: number; completedFitCalls: number; upcomingConsultations: number; heldConsultations: number; suppressedIdentities: number};
  proposals: {draft: number; approvedAwaitingAcceptance: number; accepted: number; indicativeDraftCents: number; offeredCents: number; contractedCents: number};
  periodFinance: OwnerPeriodData;
  calendar: {id: string; title: string; scheduledAt: string; status: string; durationMin: number}[];
  retention: {retained: number; exited: number; pending: number; renewalRate: number | null};
  delivery: {openMilestones: number; overdueMilestones: number; activeClients: number; acceptedActive: number; modeledAcceptedActive: number;
    estimatedSetupHours: number; estimatedRecurringHours: number; includedAdvisoryHours: number; modeledRecurringFeeCents: number; modeledRecurringContributionCents: number};
};

export default function OwnerMetrics() {
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [metrics, setMetrics] = useState<Metrics>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [available, setAvailable] = useState<number | null>(null);
  const [capacity, setCapacity] = useState<Record<string, Partial<Record<string, number>>>>({});
  const extras = metrics ? (capacity[metrics.periodFinance.period] ?? {}) : {};
  const plannedExtras = Object.values(extras).reduce<number>((sum, value) => sum + (value ?? 0), 0);
  const [setup, setSetup] = useState<number | null>(null);
  const [reserve, setReserve] = useState<number | null>(null);

  async function load() {
    setLoading(true); setError("");
    try {setMetrics(await adminJson<Metrics>("/api/admin/owner-metrics?period=" + encodeURIComponent(month)));}
    catch (err) {setError(err instanceof Error ? err.message : "Could not load business operations.");}
    finally {setLoading(false);}
  }

  const meetingHours = metrics ? metrics.calendar.reduce((sum, item) => sum + item.durationMin, 0) / 60 : null;
  const usable = available !== null && setup !== null && reserve !== null && metrics
    ? available - plannedExtras - setup - reserve - (metrics.periodFinance.totals.plannedHours ?? 0) - (meetingHours ?? 0) : null;
  return <section className={card} aria-label="Business operations and founder capacity">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-lg font-bold">Business operations</h2>
      <button type="button" className="btn-secondary" disabled={loading} onClick={() => void load()}>{metrics ? "Refresh metrics" : "Load operations metrics"}</button>
    </div>
    <TextField label="Reporting month (UTC)" type="month" value={month} onChange={setMonth} />
    {loading && <p role="status">Loading operations metrics…</p>}
    {error && <p role="alert">{error}</p>}
    {metrics && <>
      <p className="text-sm">Recorded totals through {new Date(metrics.asOf).toLocaleString()}. Prospect stages are a current snapshot.</p>
      {!metrics.completeProposalCoverage && <p role="status">Proposal totals cover the most recent records. Export for a complete commercial history.</p>}
      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {([
          ["Completed intakes", metrics.funnel.completedIntakes], ["Completed fit calls", metrics.funnel.completedFitCalls],
          ["Consultations held", metrics.funnel.heldConsultations], ["Consultations in next 30 days", metrics.funnel.upcomingConsultations],
          ["Permanently suppressed contact identities", metrics.funnel.suppressedIdentities],
          ["Draft proposals", metrics.proposals.draft], ["Approved awaiting acceptance", metrics.proposals.approvedAwaitingAcceptance],
          ["Accepted proposals", metrics.proposals.accepted], ["Draft quoted value (indicative)", usd(metrics.proposals.indicativeDraftCents)],
          ["Approved offered value", usd(metrics.proposals.offeredCents)], ["Accepted proposal value", usd(metrics.proposals.contractedCents)],
          ["Active clients", metrics.delivery.activeClients], ["Open assigned milestones", metrics.delivery.openMilestones],
          ["Overdue assigned milestones", metrics.delivery.overdueMilestones],
          ["Modeled active recurring fees per month", usd(metrics.delivery.modeledAcceptedActive ? metrics.delivery.modeledRecurringFeeCents : null)],
          ["Modeled active monthly contribution", usd(metrics.delivery.modeledAcceptedActive ? metrics.delivery.modeledRecurringContributionCents : null)],
          ["Modeled advisory hours per month", metrics.delivery.includedAdvisoryHours],
        ] as const).map(([label, value]) => <div key={label}><dt className="text-sm font-medium">{label}</dt><dd>{value}</dd></div>)}
      </dl>
      <p className="text-sm">Current recurring estimates cover {metrics.delivery.modeledAcceptedActive} of {metrics.delivery.acceptedActive} accepted proposals for active clients.</p>
      <OwnerPeriod data={metrics.periodFinance} />
      <section className={card}>
        <h3 className="font-semibold">Renewal reviews · {metrics.periodFinance.period}</h3>
        <p className="text-sm">{metrics.retention.retained} renewed · {metrics.retention.exited} ended or handed off · {metrics.retention.pending} pending.</p>
        <p className="text-sm">Retention among decided reviews {metrics.retention.renewalRate === null ? "Unavailable" :
          new Intl.NumberFormat("en-US", {style: "percent", maximumFractionDigits: 1}).format(metrics.retention.renewalRate)}.</p>
      </section>
      <details className="space-y-3">
        <summary className="cursor-pointer font-semibold">Prospect stages</summary>
        {Object.keys(metrics.pipeline).length ? <dl className="grid gap-2 sm:grid-cols-3">{Object.entries(metrics.pipeline).map(([stage, count]) =>
          <div key={stage}><dt>{stage.replaceAll("_", " ").toLowerCase()}</dt><dd>{count}</dd></div>)}</dl> : <p>No prospect records yet.</p>}
      </details>
      <details className="space-y-3">
        <summary className="cursor-pointer font-semibold">Fractional leadership portfolio</summary>
        {metrics.completeAdvisoryCoverage === false && <p className="text-sm">Showing the 100 most recent published engagement reviews.</p>}
        {!metrics.advisoryPortfolio?.length && <p className="text-sm">No published advisory reviews are recorded.</p>}
        <ul className="space-y-3">{(metrics.advisoryPortfolio ?? []).map(row => <li key={row.clientId + row.workspace} className="text-sm">
          <a className="font-semibold underline" href={"/admin/clients/" + encodeURIComponent(row.clientId) + "/engagement"}>{row.company ?? row.title}</a>
          <p>{row.period} · Revision {row.version} · {row.utilization.includedHours}/{row.utilization.allocatedHours} included hours used
            {row.utilization.pendingHours != null && " · " + row.utilization.pendingHours + " pending"}
            {row.utilization.approvedAdditionalHours != null && " · " + row.utilization.approvedAdditionalHours + " approved additional"}</p>
          {row.outcomes != null && <p>{row.outcomes} reviewed objectives · {row.atRisk ?? 0} at risk</p>}
          {row.renewal && <p>{row.renewal.status} · Renewal review {row.renewal.reviewOn}</p>}
        </li>)}</ul>
      </details>
      <section className={card}>
        <h3 className="font-semibold">Monthly founder capacity scenario</h3>
        <p className="text-sm">{metrics.periodFinance.totals.plannedHours ?? "Unavailable"} modeled delivery hours · {meetingHours ?? "Unavailable"} calendar hours · {metrics.periodFinance.totals.recordedHours ?? "Unavailable"} recorded delivery hours. Enter additional planned hours outside the modeled commitments.</p>
        <details>
          <summary className="cursor-pointer">Consultation calendar</summary>
          {metrics.calendar.length ? <ul className="space-y-1 text-sm">{metrics.calendar.map(item =>
            <li key={item.id}>{new Date(item.scheduledAt).toLocaleString()} · {item.title} · {item.durationMin} minutes · {item.status.toLowerCase()}</li>)}</ul> :
            <p className="text-sm">No consultation records in this month.</p>}
        </details>
        <div className={formGrid}>
          <NumericField label="Available founder hours" value={available} onChange={setAvailable} />
          <NumericField label="Additional planned implementation hours" value={setup} onChange={setSetup} />
          {["Sales and discovery", "Administration", "Additional advisory", "Additional monitoring", "Additional support"].map(label =>
            <NumericField key={label} label={label + " hours"} value={extras[label] ?? null} onChange={hours =>
              setCapacity(current => ({...current, [metrics.periodFinance.period]: {...extras, [label]: hours ?? undefined}}))} />)}
          <NumericField label="Incident reserve hours" value={reserve} onChange={setReserve} />
        </div>
        <p role="status">{usable === null ? "Complete the scenario to see available capacity."
          : usable < 0 ? "Scenario exceeds capacity by " + Math.abs(usable).toFixed(1) + " hours."
          : usable.toFixed(1) + " hours available after recorded and planned commitments."}</p>
      </section>
    </>}
  </section>;
}
