import { useState } from "react";

const examples = {
  baseline: {clicks: 120, sessions: 85, inquiries: 4, mentions: 1},
  after: {clicks: 154, sessions: 111, inquiries: 8, mentions: 2},
};

export default function SearchVisibilityDemonstration() {
  const [view, setView] = useState<keyof typeof examples>("baseline");
  const [comparable, setComparable] = useState(true);
  const evidence = examples[view];
  return <section className="marketing-shell mb-12 sm:mb-16" aria-labelledby="search-scenario">
    <div className="space-y-5 rounded-xl border border-canvas-border bg-canvas-1 p-4 sm:p-8">
      <h2 id="search-scenario" className="section-heading max-w-[24ch]">Follow an inquiry from search to the service team</h2>
      <p className="marketing-search-copy">Compare two illustrative 28-day windows after a local service business publishes clearer service and location pages.</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={view === "baseline" ? "btn-primary" : "btn-secondary"} aria-pressed={view === "baseline"}
          onClick={() => setView("baseline")}>Baseline window</button>
        <button type="button" className={view === "after" ? "btn-primary" : "btn-secondary"} aria-pressed={view === "after"}
          onClick={() => setView("after")}>Updated service pages</button>
      </div>
      <div aria-live="polite">
        <dl className="marketing-content-change grid gap-x-5 sm:grid-cols-3" key={view}>
          <div className="border-t border-canvas-border py-3"><dt className="font-semibold">Search Console</dt><dd>{evidence.clicks} Google Search clicks</dd></div>
          <div className="border-t border-canvas-border py-3"><dt className="font-semibold">GA4 organic sessions</dt><dd>{evidence.sessions} sessions · {evidence.inquiries} tracked inquiry events</dd></div>
          <div className="border-t border-canvas-border py-3"><dt className="font-semibold">Answer engine sample</dt><dd>{evidence.mentions} mentions across five reviewed prompts</dd></div>
        </dl>
      </div>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={comparable}
        onChange={event => setComparable(event.target.checked)}/> Compare the same page scope, tracking rules and prompt set</label>
      <p role="status">{!comparable ? "Review the tracking or scope change before comparing the windows." :
        view === "after" ? "The sample shows 34 more Search Console clicks and four more tracked inquiry events. Review inquiry quality and other changes before attributing an outcome." :
          "The baseline shows what the team can measure before changing its pages."}</p>
      <a href="/guides/search-visibility" className="btn-ghost">Read the search visibility checklist</a>
    </div>
  </section>;
}
