import { industrySites, industryPath } from "@/content/industrySites";
import { ArrowUpRight } from "lucide-react";
import { useState } from "react";
import { Link } from "wouter";
import { VERTICALS, type Vertical } from "@/content/verticals";

function VerticalCard({ v }: { v: Vertical }) {
  return (
    <ul className="divide-y divide-canvas-border border-t border-canvas-border">
      {v.workflows.map(workflow => (
        <li key={workflow.name} className="py-3">
          <p className="font-semibold">{workflow.name}</p>
          <p className="mt-1 text-[var(--canvas-text-2)]">{workflow.what}</p>
        </li>
      ))}
    </ul>
  );
}

export default function WhoWeHelp() {
  const [activeId, setActiveId] = useState(VERTICALS[0]!.id);
  const active = VERTICALS.find((v) => v.id === activeId) ?? VERTICALS[0]!;

  return (
    <section
      id="who-we-help"
      className="marketing-section"
      style={{ background: "var(--canvas-2)", borderTop: "1px solid var(--canvas-border)", borderBottom: "1px solid var(--canvas-border)" }}
      aria-labelledby="who-heading"
    >
      <div className="marketing-shell">
        <div className="mb-6 max-w-2xl">
          <h2 id="who-heading" className="section-heading mb-3">What could ATG build for you?</h2>
          <p className="marketing-lede text-[var(--canvas-text-2)]">Pick a business type or household to see examples of workflows ATG can set up.</p>
        </div>
        <div className="grid gap-5 lg:grid-cols-[minmax(0,.68fr)_minmax(0,1.32fr)] lg:gap-8">
          <div aria-label="Choose a workflow example" role="group">
            <div className="grid grid-cols-2 gap-1.5 lg:grid-cols-1">
              {VERTICALS.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  aria-pressed={activeId === v.id}
                  onClick={() => setActiveId(v.id)}
                  className="min-h-[44px] rounded-lg px-3 py-2 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue"
                  style={{
                    background: activeId === v.id ? "var(--canvas-1)" : "transparent",
                    border: `1px solid ${activeId === v.id ? "var(--blue)" : "transparent"}`,
                    color: activeId === v.id ? "var(--canvas-text)" : "var(--canvas-text-2)",
                    boxShadow: activeId === v.id ? "0 0 0 1px rgba(59,107,255,0.08)" : "none",
                    transitionDuration: "120ms",
                  }}
                >
                  <span className="text-sm font-medium">{v.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Workflow cards */}
          <div
            className="rounded-xl p-6"
            style={{ background: "var(--canvas-1)", border: "1px solid var(--canvas-border)" }}
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-bold text-lg" style={{ color: "var(--canvas-text)", letterSpacing: "-0.02em" }}>
                {active.label}
              </h3>
              <Link to={`/intake?vertical=${encodeURIComponent(active.id)}`}>
                <span className="btn-primary text-sm" style={{ padding: "8px 14px" }}>
                  Map my workflow →
                </span>
              </Link>
            </div>
            <p className="mb-4 text-[var(--canvas-text-2)]">{active.tagline}</p>
            <div className="marketing-content-change" key={active.id}><VerticalCard v={active} /></div>
          </div>
        </div>

        <nav aria-label="Website design by industry" className="mt-8">
          <h3 className="mb-2 text-lg font-bold">Website design by industry</h3>
          <ul className="grid gap-x-6 sm:grid-cols-2 lg:grid-cols-4">
            {industrySites.map(site => <li key={site.slug}>
              <a href={industryPath(site)} className="marketing-search-link text-sm" aria-label={site.industry + " website design"}>
                {site.industry}
                <ArrowUpRight size={15} aria-hidden="true" className="ml-auto shrink-0" />
              </a>
            </li>)}
          </ul>
        </nav>
      </div>
    </section>
  );
}
