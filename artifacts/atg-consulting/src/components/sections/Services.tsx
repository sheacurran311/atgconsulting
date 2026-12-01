import { serviceDivisions, transformationServices } from "@/content/transformationServices";
import { ArrowUpRight } from "lucide-react";
import MarketingSlider from "./MarketingSlider";

const SERVICES = [
  {
    "title": "AI Strategy & Advisory",
    "description": "Assess readiness, prioritize opportunities and establish a practical AI roadmap. Fractional AI leadership provides ongoing strategic guidance within an agreed scope.",
    "offerings": [
      "AI readiness and opportunity assessment",
      "Transformation roadmap and ROI analysis",
      "Fractional AI leadership",
      "Technology and vendor advisory"
    ]
  },
  {
    "title": "AI Automation & Agents",
    "description": "Design and test repeatable workflows and bounded AI agents using approved business information, tools and review controls. Voice AI is scoped as an inbound pilot before production use.",
    "offerings": [
      "Workflow and context engineering",
      "Agentic automation and integrations",
      "Sales, prospecting and follow-up workflows",
      "Inbound voice AI pilot evaluation"
    ]
  },
  {
    "title": "Digital Transformation & Growth",
    "description": "Modernize the entire digital customer journey, from discoverability and design to customer intake, internal systems and operational reporting.",
    "offerings": [
      "Website design, redesign, migration and branding",
      "SEO/AEO and marketing workflows",
      "Custom applications and internal tools",
      "Customer intake and connected systems"
    ]
  },
  {
    "title": "Knowledge, Training & Governance",
    "description": "Make business knowledge accessible to the right people and equip your team to operate AI responsibly.",
    "offerings": [
      "Business knowledge management and AI assistants",
      "Role-specific employee training",
      "AI policies and permissions",
      "Testing, documentation and handoff"
    ]
  },
  {
    "title": "Managed AI & Optimization",
    "description": "Maintain agreed implementations, measure performance and identify improvements under a defined support agreement.",
    "offerings": [
      "Workflow health and performance reviews",
      "Cost and reliability optimization",
      "Website and SEO/AEO care",
      "Recurring reporting and support"
    ]
  },
  {
    "title": "Personal AI & Productivity",
    "description": "Get practical help with planning, organization, digital routines, personal projects and learning the tools that fit your life.",
    "offerings": [
      "Personal workflow setup",
      "Planning and organization",
      "AI tools explained and configured",
      "Hands-on training"
    ]
  }
] as const;

export default function Services() {
  return (
    <section id="services" className="marketing-section bg-canvas" aria-labelledby="services-heading">
      <div className="marketing-shell grid items-start gap-6 lg:grid-cols-[minmax(0,.8fr)_minmax(0,1.2fr)] lg:gap-16">
        <div>
          <h2 id="services-heading" className="section-heading">Find the right place to start</h2>
          <p className="marketing-lede mt-3 text-[var(--canvas-text-2)]">Choose one business problem, combine services in a full modernization project, or get hands-on technology help as an individual.</p>
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
            <a className="marketing-search-link" href="/services">Explore all services <ArrowUpRight size={16} aria-hidden="true" /></a>
            <a className="marketing-search-link" href="/intake?audience=business&service=digital-transformation">Discuss a full-service project <ArrowUpRight size={16} aria-hidden="true" /></a>
          </div>
          <p className="mt-4 text-sm text-[var(--canvas-text-2)]">You retain control of your systems and communications. ATG does not place ads or run customer communications on its servers.</p>
        </div>
        <MarketingSlider label="Service areas" slides={SERVICES.map(service => {
          const services = transformationServices.filter(item => serviceDivisions[item.division] === service.title);
          return {
            title: service.title,
            content: <article className="marketing-slide-body">
              <h3>{service.title}</h3>
              <p className="mt-2">{service.description}</p>
              <ul className="mt-3 grid gap-x-6 sm:grid-cols-2">
                {services.length ? services.map(item => <li key={item.id}>
                  <a className="marketing-search-link text-sm" href={"/services/" + item.id}>{item.name}<ArrowUpRight size={15} aria-hidden="true" className="ml-auto shrink-0" /></a>
                </li>) : service.offerings.map(offering => <li key={offering} className="border-b border-canvas-border py-2.5 text-sm">{offering}</li>)}
              </ul>
              {!services.length && <a href="/intake?audience=personal" className="btn-primary mt-4">Start a personal assessment</a>}
            </article>,
          };
        })} />
      </div>
    </section>
  );
}
