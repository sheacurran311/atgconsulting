import type { ManagedPlaybookInput, managedPlaybook } from "../../../../api-server/src/lib/managedPlaybook";

type Guide = NonNullable<ReturnType<typeof managedPlaybook>>;
export type PlaybookOption = {id: string; serviceId: string; title: string; guided: Guide; dfy: Guide};

export function ManagedWorkflowPlaybook({serviceId, selection, options, guide, editable, onChange}: {
  serviceId?: string; selection?: ManagedPlaybookInput; options: PlaybookOption[];
  guide?: Guide | null; editable: boolean; onChange: (next?: ManagedPlaybookInput) => void;
}) {
  if (!serviceId) return null;
  const candidates = options.filter(option => option.serviceId === serviceId);
  const selectedOption = candidates.find(option => option.id === selection?.specification.id);
  const current = guide ?? (selection && selectedOption?.[selection.mode]);
  if (!editable && !current) return null;
  return <section className="space-y-3">
    <h5 className="font-semibold">{current?.title ?? "Service implementation playbook"}</h5>
    {editable && <div className="space-y-2">
      <label className="block text-sm">Catalog implementation specification
        <select className="field-input w-full" value={selection?.specification.id ?? ""} onChange={event => {
          const id = event.target.value;
          onChange(id ? {mode: selection?.mode ?? "guided", specification: {id, version: 1}, reviews: []} : undefined);
        }}>
          <option value="">Choose a service specification</option>
          {candidates.map(option => <option key={option.id} value={option.id}>{option.title}</option>)}
        </select>
      </label>
      {selection && <label className="block text-sm">Implementation delivery model
        <select className="field-input w-full" value={selection.mode}
          onChange={event => onChange({...selection, mode: event.target.value === "dfy" ? "dfy" : "guided", reviews: []})}>
          <option value="guided">Guided</option><option value="dfy">DIFY</option>
        </select>
      </label>}
    </div>}
    {current && <ol className="space-y-2">{current.stages.map(stage => {
      const review = selection?.reviews.find(row => row.stage === stage.id);
      function changeReview(patch: {reviewedOn?: string; evidence?: string}) {
        if (!selection) return;
        const next = {stage: stage.id, reviewedOn: "", evidence: "", ...review, ...patch};
        onChange({...selection, reviews: [...selection.reviews.filter(row => row.stage !== stage.id), next]});
      }
      return <li key={stage.id} className="rounded border border-canvas-border p-3 text-sm">
        <details>
          <summary className="cursor-pointer capitalize">{stage.id} · {review?.reviewedOn || "Awaiting review"}</summary>
          <p>{stage.owner}</p>
          <ul className="list-disc pl-5">{stage.guidance.map(note => <li key={note}>{note}</li>)}</ul>
          {editable && <>
            <label className="mt-2 block">Reviewed on<input type="date" className="field-input w-full"
              value={review?.reviewedOn ?? ""} onChange={event => changeReview({reviewedOn: event.target.value})}/></label>
            <label className="mt-2 block">Private review evidence<input className="field-input w-full" maxLength={1500}
              value={review?.evidence ?? ""} onChange={event => changeReview({evidence: event.target.value})}/></label>
            {review && selection && <button type="button" className="btn-secondary mt-2"
              onClick={() => onChange({...selection, reviews: selection.reviews.filter(row => row.stage !== stage.id)})}>Remove stage review</button>}
          </>}
        </details>
      </li>;
    })}</ol>}
  </section>;
}
