import { EngagementFinanceSummary } from "./EngagementFinanceSummary";
import PrintableAgreement from "../PrintableAgreement";
import type { ReactNode } from "react";
import { usd, type WorkspaceRecord, type ValueReportInput } from "@/lib/engagementWorkspace";

function Fact({label, children}: {label: string; children: ReactNode}) {
  return <div className="min-w-0"><dt className="font-semibold">{label}</dt><dd className="whitespace-pre-line break-words">{children}</dd></div>;
}

const readinessLabels = {infrastructure: "Digital infrastructure", data: "Data readiness", process: "Process maturity",
  adoption: "AI adoption", governance: "Governance", team: "Team readiness"};

const valueText = (value: number | null) => value === null ? "Unavailable" : value.toLocaleString("en-US", {maximumFractionDigits: 2});
type Evidence = ValueReportInput["kpis"][number]["observationEvidence"];
function EvidenceNote({value}: {value: Evidence}) {
  return value ? <>{value.classification} · {value.capturedOn}{value.reference && " · " + value.reference}{value.method && <><br />{value.method}</>}</> : <>Unavailable</>;
}

export function EngagementRecord({record}: {record: Exclude<WorkspaceRecord, {kind: "estimate"}>}) {
  if (record.kind === "sla-incident") {
    const item = record.content;
    return <div className="space-y-2 break-words text-sm">
      <h3 className="font-semibold">{item.reference} · {item.title}</h3>
      <p>{item.severity} · Executed SLA revision {item.slaVersion}</p>
      <p>Reported {item.reportedAt} · Response {item.respondedAt ?? "unknown"} · Restoration {item.restoredAt ?? "unknown"}</p>
      <p>{item.evidence}</p>
    </div>;
  }
  if (record.kind === "financial") {
    const {content} = record;
    return <article className="space-y-2 break-words text-sm">
      <h3 className="font-semibold">{content.title} · {content.financialPeriod}</h3>
      <p>{content.evidenceClass} · {content.sourceSystem} · {content.sourceRecord}</p>
      <p>{usd(content.grossCents)} documented change · {usd(content.attributableCents)} attributable · {content.attributionConfidence} confidence</p>
      <p>{content.attributionMethod}</p><p>{content.limitations}</p>
    </article>;
  }
  if (record.kind === "readiness") {
    const {content, calculation} = record;
    return <article className="space-y-3 break-words text-sm">
      <h3 className="font-bold">{content.title} · {content.period}</h3>
      <p>{calculation.coverage} of {calculation.total} dimensions assessed · Overall {calculation.score === null ? "awaiting evidence" : calculation.score + "/100"}</p>
      <p className="whitespace-pre-line">{content.summary}</p>
      <dl className="grid gap-3 sm:grid-cols-2">{Object.entries(content.scores).map(([key, item]) =>
        <Fact key={key} label={readinessLabels[key as keyof typeof readinessLabels]}>{item.score === null ? "Unknown" : item.score + "/4"}</Fact>)}</dl>
      {content.recommendations.length > 0 && <ul className="ml-5 list-disc">{content.recommendations.map((item, index) =>
        <li key={index}>{readinessLabels[item.dimension]} · {item.action}</li>)}</ul>}
    </article>;
  }
  if (record.kind === "opportunity") {
    const {content, calculation} = record;
    return <article className="space-y-3 break-words text-sm">
      <h3 className="font-bold">{content.reference} · {content.title}</h3>
      {calculation && <>
        <p>Weighted score {calculation.score === null ? "awaiting evidence" : calculation.score + "/100"} · {calculation.priority}</p>
        {calculation.missing.length > 0 && <p>Missing scores · {calculation.missing.join(", ")}</p>}
        {calculation.gate.reasons.length > 0 && <p>Governance · {calculation.gate.reasons.join(". ")}</p>}
        {calculation.candidates && <p>Catalog candidates · {[
          ...calculation.candidates.recipes, ...calculation.candidates.templates, ...calculation.candidates.modules,
        ].map(item => item.title).join(", ") || calculation.candidates.gap}</p>}
      </>}
      <p>{content.recommendation}</p>
    </article>;
  }
  if (record.kind === "measurement") {
    const {content, calculation, definitions} = record;
    return <article className="space-y-4 break-words text-sm">
      <h3 className="font-bold">{content.title} · revision {record.version}</h3>
      <p className="whitespace-pre-line">{content.objectives}</p>
      <p>Reporting · {content.cadence} · First evaluation {content.evaluationOn}</p>
      {content.amendment && <p>Amends revision {content.amendment.priorVersion} effective {content.amendment.effectiveMonth}. {content.amendment.reason}</p>}
      {content.metrics.map(row => {
        const definition = definitions.find(item => item.id === row.kpiId);
        return <section key={row.kpiId + row.workstream} className="rounded-lg border border-canvas-border p-3">
          <h4 className="font-semibold">{definition?.name ?? row.kpiId} · {row.workstream}</h4>
          <p>{definition?.formula} · {definition?.unit}</p>
          <dl className="grid gap-3 sm:grid-cols-2">
            <Fact label="Baseline">{row.baseline === null ? "Unknown. " + row.collectionPlan : valueText(row.baseline)} · {row.baselineStart} to {row.baselineEnd}</Fact>
            <Fact label="Target">{valueText(row.target)}</Fact>
            <Fact label="Owner and source">{row.owner} · {row.source}</Fact>
            <Fact label="Evidence">{row.evidenceClass} · {row.evidence}</Fact>
            <Fact label="Comparable workload">{row.comparableWorkload}</Fact>
            <Fact label="Attribution and limitations">{row.attribution}. {row.limitations}</Fact>
          </dl>
        </section>;
      })}
      {calculation && <section className="space-y-2">
        <h4 className="font-semibold">Forecast scenarios</h4>
        <p>Estimates use the reviewed assumptions. Recovered employee capacity is measured independently of projected financial benefits.</p>
        {record.forecastOrdered === false && <p>Scenario results vary by measure and assumption.</p>}
        <div className="grid gap-3 xl:grid-cols-3">{Object.entries(calculation).map(([key, result]) => <section key={key} className="rounded-lg border border-canvas-border p-3">
          <h5 className="mb-1 font-semibold capitalize">{key}</h5>
          <dl className="space-y-2">
            <Fact label="Monthly capacity after ramp-up">{valueText(result.capacityHours)} hours</Fact>
            <Fact label="Estimated monthly capacity value">{usd(result.capacityValueCents)}</Fact>
            <Fact label="Projected monthly financial benefit">{usd(result.monthlyBenefitCents)}</Fact>
            <Fact label="Net monthly benefit after ramp-up">{usd(result.monthlyNetCents)}</Fact>
            <Fact label="Net benefit over the term">{usd(result.cumulativeNetCents)}</Fact>
            <Fact label="Projected ROI">{result.roiPercent === null ? "Unavailable" : valueText(result.roiPercent) + "%"}</Fact>
            <Fact label="Payback">{result.paybackMonth === null ? "Unavailable in the stated term" : "Month " + result.paybackMonth}</Fact>
          </dl>
        </section>)}</div>
      </section>}
    </article>;
  }
  if (record.kind === "value") {
    const {content, calculation, reviewedEvidence} = record;
    return <article className="space-y-4 break-words">
      <h3 className="font-bold">Value realization · {content.period}</h3>
      <p className="whitespace-pre-line text-sm">{content.summary}</p>
      {record.reviewedEvidence?.measurementVersion && <p className="text-sm">Measurement plan revision {record.reviewedEvidence.measurementVersion}</p>}
      <dl className="grid gap-3 text-sm sm:grid-cols-2">
        <Fact label="Projected capacity recovered">{valueText(content.projectedCapacityHours)}{content.projectedCapacityHours === null ? "" : " hours"}</Fact>
        {content.sections && <Fact label="Measured recovered capacity">
          {valueText(content.sections.verifiedCapacityHours)}{content.sections.verifiedCapacityHours !== null && " hours"}
          {content.sections.capacityEvidence && <><br /><EvidenceNote value={content.sections.capacityEvidence} /></>}
        </Fact>}
        <Fact label="Projected cash benefit">{usd(content.projectedCashCents)}</Fact>
        <Fact label="Documented realized cash benefit">{usd(calculation.realizedCashCents)}</Fact>
        <Fact label="Documented actual cost">{usd(content.actualCostCents)}</Fact>
        <Fact label="Documented net cash benefit">{usd(calculation.netCashCents)}</Fact>
        <Fact label="Realized ROI">{calculation.actualRoiPercent === null ? "Unavailable" : valueText(calculation.actualRoiPercent) + "%"}</Fact>
      </dl>
      {content.financialCoverage && <dl className="grid gap-2 text-sm sm:grid-cols-3">
        {(["collections", "expenses", "benefits"] as const).map(key => <Fact key={key} label={key[0]!.toUpperCase() + key.slice(1) + " coverage"}>
          {content.financialCoverage![key].replace("reviewed-complete", "Reviewed complete")}
        </Fact>)}
        <Fact label="Accounting coverage limitations">{content.financialCoverage.limitations}</Fact>
      </dl>}
      {reviewedEvidence?.cash && <section aria-label="Financial coverage at publication">
        <EngagementFinanceSummary summary={reviewedEvidence.finance} reconciliation={reviewedEvidence.cash} />
      </section>}
      {reviewedEvidence?.searchEvidence && <section className="text-sm">
        <h4 className="font-semibold">Reviewed search evidence · Revision {reviewedEvidence.searchEvidence.version}</h4>
        <p>Search Console clicks {reviewedEvidence.searchEvidence.searchConsole.baseline} baseline · {reviewedEvidence.searchEvidence.searchConsole.clicks} current.</p>
        {reviewedEvidence.searchEvidence.ga4 && <p>GA4 organic sessions {reviewedEvidence.searchEvidence.ga4.organicSessions} · Key events {reviewedEvidence.searchEvidence.ga4.keyEvents}.</p>}
        <p>Sampled answer mentions {reviewedEvidence.searchEvidence.aeo.mentions}/{reviewedEvidence.searchEvidence.aeo.samples}
          {reviewedEvidence.searchEvidence.aeo.querySet && " · " + reviewedEvidence.searchEvidence.aeo.querySet.reference +
            " v" + reviewedEvidence.searchEvidence.aeo.querySet.version}</p>
      </section>}
      {reviewedEvidence?.kpiCoverage && <p className="text-sm">
        {reviewedEvidence.kpiCoverage.atTarget} at target · {reviewedEvidence.kpiCoverage.compared} of {reviewedEvidence.kpiCoverage.total} observations comparable to target
      </p>}
      {content.kpis.map((metric, index) => {
        const comparison = reviewedEvidence?.observations?.[index];
        return <section key={index} className="space-y-2 rounded-lg border border-canvas-border p-3 text-sm">
        <h4 className="font-bold">{metric.name} · {metric.unit}{(comparison?.basis ?? metric.sample?.basis) === "per-unit" && " per unit"}</h4>
        <dl className="grid gap-3 sm:grid-cols-2">
          <Fact label="Owner and desired direction">{metric.owner} · {metric.direction}</Fact>
          <Fact label="Baseline">{valueText(comparison ? comparison.baseline : metric.baseline)} · {metric.baselineStart} to {metric.baselineEnd}</Fact>
          <Fact label="Projected and observed">{valueText(metric.projected)} projected · {valueText(comparison ? comparison.observed : metric.observed)} observed</Fact>
          <Fact label="Observation period">{metric.observationStart} to {metric.observationEnd}</Fact>
          {comparison && <Fact label="Approved workstream comparison">
            {comparison.label} · Plan v{comparison.version}<br/>
            Target {valueText(comparison.target)} · Variance from target {valueText(comparison.targetVariance)} ·
            Variance from forecast {valueText(comparison.forecastVariance)}
          </Fact>}
          <Fact label="Observed change">{valueText(comparison ? comparison.baselineVariance : calculation.observedChanges[index])}</Fact>
          <Fact label="Attribution confidence">{metric.attribution}</Fact>
          <Fact label="Baseline evidence"><EvidenceNote value={metric.baselineEvidence} /></Fact>
          <Fact label="Observation evidence"><EvidenceNote value={metric.observationEvidence} /></Fact>
          <Fact label="Dependencies and attribution rationale">{metric.dependencies}</Fact>
        </dl>
      </section>;})}
      {reviewedEvidence?.forecasts && <section className="space-y-2 text-sm">
        <h4 className="font-semibold">Forecasts in the reviewed measurement plan</h4>
        {reviewedEvidence.forecastOrdered === false && <p>Scenario results vary by measure and assumption.</p>}
        <dl className="grid gap-2 sm:grid-cols-3">{Object.entries(reviewedEvidence.forecasts).map(([name, forecast]) =>
          <Fact key={name} label={name[0]!.toUpperCase() + name.slice(1)}>
            {valueText(forecast.capacityHours)} hours/month · {usd(forecast.monthlyBenefitCents)} projected monthly benefit
          </Fact>)}</dl>
      </section>}
      <dl className="space-y-3 text-sm">
        {content.realized.map((item, index) => <Fact key={index} label={item.label}>{usd(item.amountCents)} · <EvidenceNote value={item.evidence} /></Fact>)}
        {content.actualCostEvidence && <Fact label="Actual cost evidence"><EvidenceNote value={content.actualCostEvidence} /></Fact>}
        <Fact label="Limitations and assumptions">{content.limitations}</Fact>
        {content.sections && <>
          <Fact label="Implementation activity">{content.sections.implementation}</Fact>
          <Fact label="Operational health">{content.sections.operationalHealth}</Fact>
          <Fact label="Strategic roadmap">{content.sections.roadmap}</Fact>
          <Fact label="Evidence and methodology">{content.sections.methodology}</Fact>
        </>}
        {!!reviewedEvidence?.delivery?.length && <Fact label="Reviewed implementation milestones">
          <ul className="list-disc pl-5">{reviewedEvidence.delivery.map(item => <li key={item.sequence}>
            {item.title} · {item.deliverable} · {item.done ? "Complete" : "Open"}{item.stage && " · " + item.stage}
          </li>)}</ul>
        </Fact>}
        {!!reviewedEvidence?.roadmap?.entries.length && <Fact label={"Reviewed roadmap, advisory revision " + reviewedEvidence.roadmap.version}>
          <ul className="list-disc pl-5">{reviewedEvidence.roadmap.entries.map((item, index) => <li key={index}>
            {item.item} · {item.status} · {item.owner} · {item.due}
          </li>)}</ul>
        </Fact>}
        {reviewedEvidence?.readiness && <Fact label="Readiness at publication">
          {([["Original", reviewedEvidence.readiness.baseline], ["Current", reviewedEvidence.readiness.current]] as const).map(([label, row]) =>
            <div key={label}>{label} · {row.period} revision {row.version} · {valueText(row.score)} · {row.coverage}/6 dimensions</div>)}
        </Fact>}
        {!!reviewedEvidence?.incidents.length && <Fact label="Reviewed SLA incidents">
          {reviewedEvidence.slaCoverage && <ul className="list-disc pl-5">
            {(["response", "restoration"] as const).map(key => {
              const coverage = reviewedEvidence.slaCoverage![key];
              return <li key={key}>{key[0]!.toUpperCase() + key.slice(1)} · {coverage.met} met · {coverage.breached} breached · {coverage.open} open · {coverage.unknown} unknown</li>;
            })}
          </ul>}
          <ul className="list-disc pl-5">{reviewedEvidence.incidents.map(item => <li key={item.reference}>
            {item.reference} · incident revision {item.version}{item.slaVersion && " · executed SLA revision " + item.slaVersion}
            {item.timing && <> · {valueText(item.timing.elapsedCoveredMinutes)} covered minutes as of {item.timing.asOf}
              {" · Response " + item.timing.responseStatus + " · Restoration " + item.timing.restorationStatus}</>}
            {item.exceptions && " · " + item.exceptions}
          </li>)}</ul>
        </Fact>}
        {!!record.reviewedEvidence?.finance.investmentRecords && <Fact label="Cumulative ROI at report publication">
          {record.reviewedEvidence.finance.roiPercent === null ? "Insufficient evidence" : valueText(record.reviewedEvidence.finance.roiPercent) + "%"}
        </Fact>}
        <Fact label="Next actions">{content.nextSteps}</Fact>
      </dl>
    </article>;
  }
  if (record.kind === "change") {
    const {content} = record;
    return <article className="space-y-4 break-words">
      <h3 className="font-bold">{content.reference} · {content.title}</h3>
      <dl className="grid gap-3 text-sm sm:grid-cols-2">
        <Fact label="Additional scope">{content.scope}</Fact>
        <Fact label="Reason">{content.reason}</Fact>
        <Fact label="Schedule impact">{content.timeline}</Fact>
        <Fact label="Acceptance criteria">{content.acceptance}</Fact>
        <Fact label="Included hours and rate">{content.includedHours} hours · {usd(content.additionalHourlyCents)} per hour</Fact>
        <Fact label="Additional fee and terms">{usd(content.additionalFeeCents)} · {content.commercialTerms}</Fact>
      </dl>
    </article>;
  }
  if (record.kind === "seo") {
    const {content, findings} = record;
    return <article className="space-y-4 break-words">
      <h3 className="font-bold">Search visibility · {content.period}</h3>
      <p className="whitespace-pre-line text-sm">{content.notes}</p>
      {([["Baseline", content.previous], ["Current", content.current]] as const).map(([label, snapshot]) =>
        <section key={label} className="rounded-lg border border-canvas-border p-3 text-sm">
          <h4 className="font-bold">{label} data</h4>
          <dl className="grid gap-3 sm:grid-cols-2">
            <Fact label={"Google Search Console · " + content.gsc.property}>
              {snapshot.searchConsole.start} to {snapshot.searchConsole.end}<br />
              {snapshot.searchConsole.clicks} clicks · {snapshot.searchConsole.impressions} impressions · {(100 * snapshot.searchConsole.ctr).toFixed(2)}% CTR · position {snapshot.searchConsole.averagePosition}
              <br />Source: {label === "Baseline" ? content.gsc.baselineReference : content.gsc.currentReference}
            </Fact>
            {snapshot.analytics && content.ga4 && <Fact label={"GA4 · " + content.ga4.property}>
              {snapshot.analytics.start} to {snapshot.analytics.end}<br />
              {snapshot.analytics.organicSessions} organic sessions · {snapshot.analytics.keyEvents} key events
              <br />Source: {label === "Baseline" ? content.ga4.baselineReference : content.ga4.currentReference}
            </Fact>}
          </dl>
        </section>)}
      <section className="text-sm"><h4 className="font-bold">Review signals</h4>
        {findings.length ? <ul className="space-y-2">{findings.map(item => <li key={item.id}>{item.source} · {item.explanation} {item.nextStep}</li>)}</ul>
          : <p>No configured alert threshold was met for these windows.</p>}
      </section>
      {!!content.actions.length && <section className="text-sm"><h4 className="font-bold">Remediation</h4>
        <ul className="space-y-2">{content.actions.map((item, index) =>
          <li key={index}>{item.action} · {item.owner} · Due {item.due} · {item.status}{item.evidence && " · " + item.evidence}</li>)}</ul>
      </section>}
      {!!content.aeo.length && <section className="text-sm"><h4 className="font-bold">Answer engine samples</h4>
        <ul className="space-y-2">{content.aeo.map((item, index) => <li key={index}>
          <p><strong>{item.question}</strong> · {item.platform} · {item.sampledOn} · {item.locationContext}</p>
          <p>{item.observedMention ? "Mention observed" : "No mention observed"}</p>
          <ul>{item.citations.map((url, citation) => <li key={citation}><a className="break-all underline" href={url} rel="noreferrer">{url}</a></li>)}</ul>
        </li>)}</ul>
      </section>}
    </article>;
  }
  if (record.kind === "sla") {
    const {content} = record;
    return <PrintableAgreement title={"SLA v"+record.version}><article className="space-y-4 break-words">
      <h3 className="font-bold">{content.title} · Revision {record.version} · {record.status === "executed" ? "Executed" : "Review copy"}</h3>
      <dl className="grid gap-3 text-sm sm:grid-cols-2">
        <Fact label="Parties">{content.atgParty} and {content.clientParty}</Fact>
        <Fact label="Agreement">{content.contractReference}</Fact>
        {record.signedDocumentId && <Fact label="Executed copy"><a href={"/api/documents/"+encodeURIComponent(record.signedDocumentId)+"/download"}>Download signed SLA</a></Fact>}
        <Fact label="Effective date and term">{content.effectiveDate} · {content.term}</Fact>
        <Fact label="Covered services">{content.scope}</Fact>
        <Fact label="Deliverables and acceptance">{content.deliverables}</Fact>
        <Fact label="Exclusions">{content.exclusions}</Fact>
        <Fact label="Dependencies">{content.dependencies}</Fact>
        <Fact label="Support hours and contact">{content.coverage} · {content.timezone}<br />{content.channels}</Fact>
        <Fact label="Measurement clock">{content.measurementClock}</Fact>
        <Fact label="Availability and maintenance">{content.availabilityAndMaintenance}</Fact>
        <Fact label="Security and governance">{content.governance}</Fact>
        <Fact label="Responsibilities">{content.responsibilities}</Fact>
        <Fact label="Reporting">{content.reporting}</Fact>
        <Fact label="Commercial terms">{content.commercialTerms}</Fact>
        <Fact label="Included hours">{content.includedHours}</Fact>
        <Fact label="Additional authorized work">{usd(content.additionalHourlyCents)} per hour · {content.changeAuthorization}</Fact>
        <Fact label="Escalation">{content.escalation}</Fact>
        <Fact label="Termination and handoff">{content.terminationAndHandoff}</Fact>
      </dl>
      <div className="grid gap-2 sm:grid-cols-2">{Object.entries(content.severity).map(([level, item]) =>
        <dl className="space-y-2 rounded-lg border border-canvas-border p-3 text-sm" key={level}>
          <Fact label={level}>{item.definition}</Fact>
          <Fact label="Initial response">{item.response}</Fact>
          <Fact label="Update cadence">{item.updates}</Fact>
          <Fact label="Restoration objective">{item.restoration}</Fact>
        </dl>)}</div>
    </article></PrintableAgreement>;
  }
  const {content, utilization, strategicReview} = record;
  return <article className="space-y-4 break-words">
    <h3 className="font-bold">{content.title} · {content.period}</h3>
    <dl className="grid gap-3 text-sm sm:grid-cols-2">
      <Fact label="Objectives">{content.objectives}</Fact>
      <Fact label="Decision owner">{content.decisionOwner}</Fact>
      <Fact label="Meeting cadence and next review">{content.meetingCadence} · {content.nextReview}</Fact>
      <Fact label="Advisory hours">{utilization?.includedHours ?? content.hoursUsed} used · {content.includedHours} allocated
        {utilization?.pendingHours != null && " · " + utilization.pendingHours + " pending"}
        {utilization?.approvedAdditionalHours != null && " · " + utilization.approvedAdditionalHours + " approved additional"}</Fact>
      <Fact label="Scope">{content.scope}</Fact>
      <Fact label="Exclusions">{content.exclusions}</Fact>
    </dl>
    {strategicReview && <section className="space-y-3 text-sm">
      <h4 className="font-bold">Executive scorecard</h4>
      {strategicReview.objectives.map(item => <dl key={item.id} className="rounded border border-canvas-border p-2">
        <Fact label={item.title}>{item.status} · {item.owner} · Due {item.due}
          {item.clientOutcome && <p>{item.clientOutcome}</p>}
          {item.measurement && <p>{item.measurement.kpiId} · Measurement v{item.measurement.version}</p>}</Fact>
      </dl>)}
      {strategicReview.meetings.map((item, index) => <p key={index}>{item.on} · {item.title} · {item.summary}</p>)}
      {strategicReview.obligations.map((item, index) => <p key={index}>{item.title} · {item.owner} · {item.due} · {item.status}</p>)}
      {strategicReview.renewal && <p>Renewal or handoff · {strategicReview.renewal.status} · Review {strategicReview.renewal.reviewOn} · {strategicReview.renewal.summary}</p>}
    </section>}
    <div className="grid gap-3 text-sm sm:grid-cols-2">
      <section><h4 className="font-bold">Roadmap</h4><ul className="space-y-1">{content.roadmap.map((item, index) =>
        <li key={index}>{item.item} · {item.owner} · {item.due} · {item.status}</li>)}</ul></section>
      <section><h4 className="font-bold">Decision log</h4><ul className="space-y-1">{content.decisions.map((item, index) =>
        <li key={index}>{item.date} · {item.owner} · {item.decision}</li>)}</ul></section>
      <section><h4 className="font-bold">Vendor inventory</h4><ul className="space-y-1">{content.vendors.map((item, index) =>
        <li key={index}>{item.name} · {item.purpose} · {item.owner} · Review {item.reviewDate}{item.spendCents != null && " · " + usd(item.spendCents)}</li>)}</ul></section>
    </div>
  </article>;
}
