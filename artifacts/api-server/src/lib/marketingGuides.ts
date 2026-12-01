import type { MarketingPage } from "./transformationMarketing";

const business = "/intake?audience=business&service=";
const topics = [
  {
    slug: "ai-readiness", title: "Assess your AI readiness", service: "ai-readiness", description: "Run a practical readiness walk-through before choosing AI tools or a first project.",
    steps: [
      ["Inventory the work", "List three recurring tasks. Record how often each runs, how long it takes, which systems it touches and who can approve changes."],
      ["Check six dimensions", "Review infrastructure, data, process maturity, current AI adoption, governance and team capacity. Mark missing evidence as unknown and assign an owner to collect it."],
      ["Choose a bounded pilot", "Use an approved data source and define the manual fallback. Agree on an observable result before buying tools or granting account access."],
    ],
  },
  {
    slug: "workflow-mapping", title: "Map a workflow worth automating", service: "workflow-engineering", description: "Turn a recurring task into a documented workflow with inputs, approvals, exception handling and a test plan.",
    steps: [
      ["Walk through a real example", "Write down the trigger, input, handoffs, owner and final record. Include the checks staff do from memory and any task that returns to the queue."],
      ["Plan review and recovery", "Decide which actions require approval. Run a duplicate, missing information and a revoked-access case before the first supervised trial."],
      ["Measure the manual work", "Time at least a representative sample and record the comparable workload. Recheck turnaround, mistakes and reassignment after staff have used the pilot."],
    ],
  },
  {
    slug: "roi-and-capacity", title: "Compare capacity, costs and cash", service: "performance-monitoring", description: "Estimate workflow value and check which benefits you can actually verify after implementation.",
    steps: [
      ["Set a baseline", "Log task volume and comparable handling time. Separate setup fees, ongoing costs, vendor spend and staff capacity."],
      ["Model three scenarios", "Compare conservative, expected and optimistic cases. Vary adoption, speed improvement and the share of hours that can actually reduce expenses."],
      ["Review actual evidence", "Track reclaimed hours separately from cash savings. Compare invoices and attribution evidence before counting realized financial benefit. Report missing coverage."],
    ],
  },
  {
    slug: "search-visibility", title: "Review search visibility and incoming inquiries", service: "digital-transformation", description: "A practical SEO and AEO checklist for local service businesses, with separate search, onsite and sampled answer measures.",
    steps: [
      ["Make the next step obvious", "Review one service page on a phone. Check its service area, relevant questions, contact route and what people should expect after submitting an inquiry."],
      ["Track comparable windows", "Compare Search Console clicks and impressions by page and period. Review GA4 sessions and consented key events separately and keep the property, filters and event definitions consistent."],
      ["Build a repeatable prompt set", "Save the exact customer questions, platform, location and sample date. Track observed citations and mentions with their limitations. Review again by query set and version."],
    ],
  },
  {
    slug: "smb-implementation", title: "Plan a small business implementation", service: "fractional-ai-leadership", description: "Plan a scoped implementation with approvals, training, ongoing support and an owner for each decision.",
    steps: [
      ["Agree what goes into scope", "Name the workstream owner and decision maker, select approved information sources and identify excluded systems. Record how changes are approved."],
      ["Test and hand off", "Run a supervised trial with real workflow shapes and approved records. Review the evidence, train the owner and keep an export and recovery procedure."],
      ["Schedule follow-up", "Set a review date, coverage window and response owner. Compare outcomes with the baseline and decide whether to adjust, extend or retire the implementation."],
    ],
  },
];

export const guidePages: MarketingPage[] = topics.map(({slug, title, service, description, steps}) => ({
  path: "/guides/" + slug, title, eyebrow: "ATG implementation guide", description, cta: "Start a service assessment", intake: business + service,
  sections: steps.map(([title, text]) => ({title: title!, text: text!})),
  links: [{href: "/guides", label: "All practical guides"}, {href: "/services/" + service, label: "Explore the related service"}],
}));

export const guideDirectory: MarketingPage = {
  path: "/guides", title: "Practical guides for choosing and measuring AI projects", eyebrow: "ATG consulting resources",
  description: "Use the readiness, workflow, ROI, search and implementation guides to decide what to test, how to measure it and who needs to approve it.",
  cta: "Start the free assessment", intake: "/intake?audience=business",
  sections: guidePages.map(page => ({title: page.title, text: page.description})),
  links: [...guidePages.map(page => ({href: page.path, label: page.title})), {href: "/collateral/atg-sales-packet.html", label: "Print the illustrative ATG sales packet"}],
};

export const founderPortfolio: MarketingPage = {
  path: "/portfolio", title: "Shea Curran’s founder projects", eyebrow: "ATG Consulting portfolio",
  description: "Explore Shea’s founder projects in creator loyalty, cross-chain finance and AI-agent market experiments.",
  cta: "Discuss your project", intake: "/intake?audience=business",
  sections: [
    {title: "Fandomly", text: "Creator loyalty and fan engagement. Fandomly connects engagement and reward workflows across creator platforms."},
    {title: "TruDeF.AI", text: "Cross-chain finance tools for swaps, bridging and portfolio visibility. The project explores connecting services across networks in one experience."},
    {title: "AgentBets.gg", text: "An experimental prediction-market project designed for participation by AI agents."},
  ],
  links: [{href: "/services", label: "ATG consulting services"}, {href: "/guides", label: "Practical implementation guides"}],
};
