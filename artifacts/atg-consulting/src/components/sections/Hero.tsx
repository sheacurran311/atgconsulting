import { Link } from "wouter";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import MarketingSlider from "./MarketingSlider";

const EXAMPLES = [
  { label: "Website & brand", description: "A modern website and visual identity designed around your customers, content, and business goals.", steps: ["Review the existing site and customer journey", "Define design, content and migration scope", "Build, test and launch with a clear handoff"] },
  { label: "Sales & marketing", description: "AI-assisted lead research, prospect qualification, outreach drafts and approval-controlled follow-up in your own tools.", steps: ["Map where opportunities come from", "Configure the right workflow and safeguards", "Test with examples before activating it"] },
  { label: "Personal workflows", description: "Practical systems for planning, personal organization and repetitive tasks, configured with your permission.", steps: ["Identify the recurring pain points", "Choose tools that fit your routine", "Learn to adjust, pause or improve the setup"] },
] as const;

export default function Hero() {
  const reducedMotion = useReducedMotion();
  return (
    <section className="marketing-hero relative overflow-hidden" aria-labelledby="hero-heading">
      <div className="pointer-events-none absolute inset-0 bg-dot-dark" aria-hidden="true" />
      <div className="marketing-shell relative grid min-w-0 items-center gap-8 py-11 sm:py-16 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,.85fr)] lg:gap-14 lg:py-20">
        <motion.div initial={reducedMotion ? false : { y: 10 }} animate={{ y: 0 }} transition={{ duration: reducedMotion ? 0 : 0.42 }}>
          <h1 id="hero-heading">AI systems built around your business.</h1>
          <p className="marketing-lede mt-5 text-[var(--ink-text-2)]">
            ATG helps small and midsize businesses automate workflows, build better websites, and connect the tools they already use.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/intake" className="btn-primary">Start a free assessment <ArrowRight size={16} aria-hidden="true" /></Link>
            <a href="mailto:shea@atgconsulting.io?subject=ATG%20Project%20Inquiry" className="btn-secondary-white">Discuss your project</a>
          </div>
          <p className="mt-5 text-sm text-[var(--ink-text-2)]">Based in Castle Rock, Colorado. Working with clients nationwide.</p>
        </motion.div>
        <MarketingSlider dark label="Project examples" slides={EXAMPLES.map(example => ({
          title: example.label,
          content: <article className="marketing-slide-body">
            <h2>{example.label}</h2>
            <p className="mt-2">{example.description}</p>
            <ul className="mt-4 divide-y divide-ink-border border-t border-ink-border">
              {example.steps.map(step => <li key={step} className="py-2.5 text-sm leading-snug">{step}</li>)}
            </ul>
          </article>,
        }))} />
      </div>
    </section>
  );
}
