import type { PublishedIncident } from "@/lib/engagementWorkspace";

const format = (value: string, timeZone: string) => new Date(value).toLocaleString(undefined, {timeZone, timeZoneName: "short"});

export function SlaPerformance({incidents}: {incidents: PublishedIncident[]}) {
  const open = incidents.filter(item => !item.resolvedAt).length;
  const breached = incidents.filter(item => item.timing?.responseStatus === "breached" || item.timing?.restorationStatus === "breached").length;
  const covered = incidents.filter(item => item.timing?.complete).length;
  return <section className="space-y-3 rounded-xl border border-canvas-border bg-canvas-1 p-4">
      <h3 className="font-semibold">Reviewed SLA performance</h3>
      <p className="text-sm">{open} open · {breached} with a breached target · {covered}/{incidents.length} with comparable clock evidence</p>
      {incidents.map(item => <details key={item.workspace + item.reference} className="rounded-lg border border-canvas-border p-3 text-sm">
        <summary className="cursor-pointer font-medium">{item.severity} · {item.reference} · {item.title}</summary>
        <p>Reported {new Date(item.reportedAt).toLocaleString()} · Executed SLA revision {item.slaVersion}</p>
        {item.timing ? <ul className="ml-5 list-disc">
          <li>Initial response {item.timing.response === null ? "pending evidence" : item.timing.response.toFixed(1) + " covered min"} / {item.timing.responseMinutes} min target</li>
          <li>Restoration {item.timing.restoration === null ? "pending evidence" : item.timing.restoration.toFixed(1) + " covered min"} / {item.timing.restorationMinutes} min target</li>
          <li>Resolution {item.timing.resolution === null ? "pending evidence" : item.timing.resolution.toFixed(1) + " covered min"}</li>
          <li>SLA time zone {item.timing.timezone}</li>
          {item.timing.responseStatus === "open" && item.timing.responseDeadline && <li>Response due {format(item.timing.responseDeadline, item.timing.timezone)}</li>}
          {item.timing.restorationStatus === "open" && item.timing.restorationDeadline && <li>Restoration due {format(item.timing.restorationDeadline, item.timing.timezone)}</li>}
          {item.timing.asOf && <li>Measured as of {format(item.timing.asOf, item.timing.timezone)} · Response {item.timing.responseStatus} · Restoration {item.timing.restorationStatus}</li>}
          {item.timing.complete === false && <li>Elapsed coverage exceeds the supported ten-year window.</li>}
        </ul> : <p>Covered-hours targets are unavailable for this agreement. The recorded timestamps are shown below.</p>}
        <p>{[["Acknowledged", item.acknowledgedAt], ["Responded", item.respondedAt], ["Restored", item.restoredAt], ["Resolved", item.resolvedAt]]
          .map(([label, time]) => label + " " + (time ? new Date(time).toLocaleString() : "pending evidence")).join(" · ")}</p>
        {item.exceptions && <p>{item.exceptions}</p>}
      </details>)}
    </section>;
}
