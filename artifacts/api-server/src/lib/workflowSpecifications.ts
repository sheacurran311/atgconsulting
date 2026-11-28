import { workflowProcedures } from "./workflowProcedures";
import { kpiRegistry } from "./engagementMeasurement";
import { workflowCandidates } from "./serviceWorkflowLinks";

import { workflowEstimateCatalog } from "./workflowEstimateCatalog";

export type Spec = {
  sizingId: string; readiness: string;
  id: string; serviceId: string; title: string; industry: string; trigger: string; inputs: string; output: string;
  steps: string[]; dependency: string; approval: string; effort: string; support: string; expenses: string;
  exception: string; duplicate: string; acceptance: string; tests: string[]; recovery: string;
  handoff: string; monitoring: string; kpi: string;
};
const specifications: Spec[] = [
  {
    id: "assess-digital-controls", sizingId: "29", readiness: "Read-only discovery", serviceId: "ai-readiness", title: "Establish an evidence-backed readiness baseline",
    industry: "Owner-led teams across approved SMB industries", trigger: "The fit call is completed and an assessment owner is assigned.",
    inputs: "Authorized system inventory, named owners, redacted process sample and existing AI policies.", output: "Reviewed six-dimension baseline and named evidence gaps.",
    steps: ["Inventory available evidence by dimension.", "Score only dimensions with evidence.", "Review deficiencies and assign an owner and reassessment date."],
    dependency: "Read access to approved records or a supervised walkthrough.", approval: "Consultant reviews scores. Client reviews the published summary.",
    effort: "Scoped after inventory size is known.", support: "Reassessment and evidence collection individually scoped.", expenses: "Confirm any third-party assessment tooling before use.",
    exception: "Mark unavailable evidence unknown and schedule collection.", duplicate: "Keep the first published baseline and version replacements by engagement and period.",
    acceptance: "Every recorded score cites evidence privately and every material gap has a review action.", tests: ["Unknown dimension", "Reassessment after process change", "Cross-client reference"],
    recovery: "Correct through a reviewed revision while retaining the baseline.", handoff: "Walk the owner through the rubric and priority gaps.", monitoring: "Reassess on the agreed quarterly or project cadence.", kpi: "readiness-score",
  }, {
    id: "route-service-estimates", sizingId: "12", readiness: "Controlled pilot", serviceId: "workflow-engineering", title: "Route service estimate requests to an accountable queue",
    industry: "Trades and home services", trigger: "A customer submits an estimate request through an approved form.",
    inputs: "Submission ID, service type, service ZIP and contact channel that the customer agreed to provide.", output: "One review-ready request in the client-owned dispatcher queue.",
    steps: ["Validate required fields and service availability.", "Map authorized queue rules.", "Write or update a single request and flag exceptions for manual routing."],
    dependency: "Client form and agreed CRM or shared queue with scoped write permission.", approval: "Dispatcher approves exceptions and any external response.",
    effort: "S/M. Confirm fields, routing rules and integration before quoting.", support: "Review failed submissions and rule changes per agreement.", expenses: "Confirm form or CRM plan, usage and optional hosting.",
    exception: "Quarantine invalid or out-of-area requests and retain a limited correction path.", duplicate: "Use the immutable source submission ID as the unique queue key.",
    acceptance: "Approved cases route correctly, retry creates one record and no message sends without approval.", tests: ["Duplicate submit", "Out-of-area ZIP", "CRM outage", "Wrong service"],
    recovery: "Pause the receiver and fall back to manual dispatch. Reconcile approved records before resuming.", handoff: "Teach dispatcher how to approve, correct and recover requests.",
    monitoring: "Review missing-field rate, assignment exceptions, and processing time.", kpi: "processing-time",
  }, {
    id: "assemble-approved-context", sizingId: "25", readiness: "Controlled pilot", serviceId: "context-engineering", title: "Assemble approved context for a service reply",
    industry: "Service teams with an approved FAQ", trigger: "A staff member requests a reply draft for a selected inquiry.",
    inputs: "Redacted inquiry, current service policy version, permitted FAQ sections and response constraints.", output: "Private draft with source references, unknowns and escalation flags.",
    steps: ["Classify the request.", "Retrieve only approved, current material.", "Evaluate the draft for grounding and escalate unresolved questions."],
    dependency: "Read access to approved policies and a client-controlled model workspace.", approval: "Human verifies any quoted terms and sends responses.",
    effort: "M. Size the source set, retrieval method and acceptance samples.", support: "Review context changes and failed quality checks on the agreed cadence.", expenses: "Check authorized model and storage fees.",
    exception: "Require human review when policy conflicts or sources are unavailable.", duplicate: "Cache one draft per source message and policy version, with explicit regeneration.",
    acceptance: "The accepted sample meets the agreed evaluation rubric and identifies excluded sources.", tests: ["Outdated policy", "Missing source", "Conflicting sources"],
    recovery: "Revert to the last approved policy version and disable draft generation if grounding fails.", handoff: "Teach the support owner to correct, retest and record policy versions.",
    monitoring: "Sample accuracy and material corrections after source changes.", kpi: "context-accuracy",
  }, {
    id: "review-queue-exceptions", sizingId: "46", readiness: "Controlled pilot", serviceId: "agentic-automation", title: "Prepare a bounded queue-exception review",
    industry: "Service and operations teams", trigger: "Operator requests a review or starts an approved read-only schedule.",
    inputs: "Allowed queue state, exception rule set, run budget, and approved source references.", output: "Private exception queue with a rationale and owner.",
    steps: ["Read the selected queue.", "Match records against deterministic exceptions.", "Draft a recommendation and stop at the review boundary."],
    dependency: "Read-only scoped access in the client workspace and a declared action allowlist.", approval: "Queue owner reviews each proposed update. Agent records neither messages nor changes automatically.",
    effort: "M/L. Size tool count and test coverage.", support: "Review run failures, cost and human intervention.", expenses: "Confirm model and native platform usage.",
    exception: "Stop on ambiguity, denied access or run budget overrun.", duplicate: "Group repeated runs by queue revision and exception ID.",
    acceptance: "Each recommendation is supported by a permitted source and carries its expected next reviewer.", tests: ["Missing permissions", "Duplicate schedule", "Failed read", "Changed source format"],
    recovery: "Pause the native schedule and provide a manual queue export review.", handoff: "Teach the owner how to inspect sources, approve work and turn off the schedule.",
    monitoring: "Track successful task completion, exceptions, intervention and execution cost.", kpi: "agent-intervention",
  }, {
    id: "compare-quote-queue", sizingId: "22", readiness: "Controlled pilot", serviceId: "custom-tools", title: "Build a private quote status dashboard",
    industry: "Trades and small professional services teams", trigger: "Approved staff member opens the dashboard or requests a refresh.",
    inputs: "Minimal approved quote IDs, stages, due dates and owner references.", output: "Role-scoped status view with exceptions and authorized export.",
    steps: ["Map source records and access roles.", "Display validated stage and due date.", "Verify export and ownership boundaries with separate accounts."],
    dependency: "Approved data source, hosting owner and auth roles.", approval: "Client decision owner accepts role matrix, display fields and data retention.",
    effort: "M/L. Scope access and sources separately.", support: "Monitor read failures and review access changes.", expenses: "Confirm app hosting and required licenses.",
    exception: "Show data freshness and withhold totals when the source is incomplete.", duplicate: "Join by source quote ID, not customer name or free text.",
    acceptance: "Authorized operators see approved records, stale data is labeled and other tenants have no access.", tests: ["Role change", "Stale source", "Missing owner", "Duplicate ID"],
    recovery: "Disable the dashboard and fall back to the approved source view.", handoff: "Deliver field mapping, ownership and recovery instructions.",
    monitoring: "Review adoption, read errors and missing stage frequency.", kpi: "tool-adoption",
  }, {
    id: "modernize-inquiry-path", sizingId: "39", readiness: "Controlled pilot", serviceId: "digital-transformation", title: "Modernize one high-priority service inquiry path",
    industry: "Local services, trades and scoped professional practices", trigger: "The client approves a service page and intake improvement.",
    inputs: "Public page, business contact details, service boundaries and authorized conversion baseline.", output: "Reviewed service page and clearly routed inquiry path.",
    steps: ["Review mobile navigation and public search evidence.", "Rewrite the service page and route an approved inquiry.", "Measure page visibility and comparable form behavior."],
    dependency: "Scoped hosting and analytics access, review of any data collected.", approval: "Client approves copy, fields, legal claims and production release.",
    effort: "S to L based on CMS, redirects and integration.", support: "Review conversion tracking and post-launch issues.", expenses: "Confirm hosting, forms and optional search tooling.",
    exception: "Keep repeat sources or disrupted tracking visible in reporting.", duplicate: "Use one stable canonical page and one submission event ID per accepted request.",
    acceptance: "Service intent carries into intake and the CTA, metadata, mobile layout and redirects pass the agreed checks.", tests: ["Mobile keyboard", "Expired link", "Successful inquiry", "Duplicate event"],
    recovery: "Restore reviewed page revision and original routing, then recheck tags.", handoff: "Deliver ownership, editing notes and tracking definitions.",
    monitoring: "Review Search Console and GA4 metrics separately under comparable scope.", kpi: "inquiry-conversion",
  }, {
    id: "audit-knowledge-answer", sizingId: "45", readiness: "Read-only discovery", serviceId: "knowledge-management", title: "Validate answers against current SOPs",
    industry: "Small support and field operations teams", trigger: "Staff member asks an approved operational question.",
    inputs: "Permission-scoped SOP index, test questions and expected references.", output: "Reviewed answer, citation and escalation when evidence is incomplete.",
    steps: ["Limit retrieval by role and source owner.", "Choose current approved excerpts.", "Test relevance, correct citations and abstention."],
    dependency: "Authorized source repository and review ownership.", approval: "A human approves source updates and handling of unresolved queries.",
    effort: "M/L depending on source governance and evaluation set.", support: "Review stale sources and recurring incorrect answers.", expenses: "Verify storage, model and retrieval costs.",
    exception: "Return the named escalation path when authoritative evidence is missing.", duplicate: "Deduplicate documents by approved reference and revision.",
    acceptance: "Reviewed sample answers are authorized, grounded and cite the correct revision.", tests: ["Expired SOP", "Denied role", "Unsourced answer"],
    recovery: "Hide invalid records and return to manual source lookup.", handoff: "Train owners on publishing and removing sources securely.",
    monitoring: "Track answer quality and checked knowledge freshness.", kpi: "knowledge-freshness",
  }, {
    id: "review-ai-control-register", sizingId: "50", readiness: "Owner authorization", serviceId: "ai-governance", title: "Review AI controls before a new workflow is configured",
    industry: "All approved industries with service-specific restrictions", trigger: "New implementation, scope change or governance review date.",
    inputs: "Current Business Context Profile, systems, authorization, decision owner and approved data categories.", output: "Reviewed controls, unresolved risks and scope of authorized work.",
    steps: ["Confirm system ownership and data permissions.", "Review human approval and escalation controls.", "Record restrictions, approvals and the next review."],
    dependency: "Authorized client contact and current context version.", approval: "Named decision owner signs off on permitted scope. Restricted architecture follows separate approval.",
    effort: "Scope controls by use case and regulatory exposure.", support: "Periodic review and revalidation on material changes.", expenses: "Confirm any specialist review costs separately.",
    exception: "Hold work when data is restricted or permissions are unknown.", duplicate: "Keep one control identifier with dated evidence and immutable reviews.",
    acceptance: "Active use references current governance and written authorization.", tests: ["Outdated context", "Unknown source permission", "Restricted data", "Missing operator escalation"],
    recovery: "Pause the workflow and revoke access while the owner reviews changed conditions.", handoff: "Provide reviewers with scope and escalation runbook.",
    monitoring: "Track control coverage and unresolved risks.", kpi: "governance-coverage",
  }, {
    id: "practice-workflow-handoff", sizingId: "27", readiness: "Read-only discovery", serviceId: "ai-training", title: "Run a role-based correction and recovery exercise",
    industry: "Small teams adopting a new tool or workflow", trigger: "Approved pilot passes technical acceptance and is ready for staff training.",
    inputs: "Approved redacted scenarios, employee roles, correction rubrics and recovery instructions.", output: "Competency evidence and a role-specific follow-up plan.",
    steps: ["Demonstrate the normal task.", "Have the employee complete a similar task independently.", "Practice an exception and document where additional training is needed."],
    dependency: "Client-controlled sandbox and consenting participants.", approval: "Trainer and workflow owner agree the proficiency rubric before scoring.",
    effort: "Scope by roles and scenarios, including a supporting guide.", support: "Follow-up learning review and new-user handoff.", expenses: "Confirm workspace and training seat costs.",
    exception: "Offer individual follow-up if baseline competency cannot be measured.", duplicate: "Count one accepted assessment per participant, skill and version.",
    acceptance: "Users can run the approved steps and demonstrate safe pause or escalation.", tests: ["Incomplete inputs", "Permission loss", "Correction", "Escalation"],
    recovery: "Return to the supported manual process until competency is evidenced.", handoff: "Provide approved practice examples and recovery instructions.",
    monitoring: "Track demonstrated competency and actual use when authorized.", kpi: "training-competency",
  }, {
    id: "observe-inbound-routing-pilot", sizingId: "06", readiness: "Inbound pilot only", serviceId: "voice-ai", title: "Review an authorized inbound routing pilot",
    industry: "Home services with named dispatcher or answering owner", trigger: "Approved synthetic inbound test call during an agreed pilot.",
    inputs: "Authorized routing matrix, hours, opt-out and fallback policies, and synthetic caller scenarios.", output: "Reviewed call disposition and approved escalation evidence.",
    steps: ["Check telephony permissions and exclusions.", "Test agreed inbound routing and human takeover.", "Review dispositions and classify failures before widening scope."],
    dependency: "Approved test number, qualified legal review and authorized telephony configuration.", approval: "Client authorizes use and scope, with a separate pilot acceptance before production.",
    effort: "L/custom based on queue rules, privacy and telephony.", support: "Review failover and disposition quality.", expenses: "Confirm phone provider, minutes, recording policy and model fees.",
    exception: "Route emergencies and uncertain intents to the approved human fallback.", duplicate: "Keep a stable provider call ID when recording aggregate evidence.",
    acceptance: "Synthetic calls route correctly without unauthorized recording, external dialing or unsupported promises.", tests: ["Off hours", "Emergency intent", "Transfer unavailable", "Unknown intent"],
    recovery: "Disable AI routing and restore client-owned human answering.", handoff: "Teach the dispatcher pause, recovery and review steps.",
    monitoring: "Analyze aggregate answered calls and correct escalations after approval.", kpi: "voice-escalation",
  }, {
    id: "review-health-and-failure", sizingId: "49", readiness: "Read-only discovery", serviceId: "performance-monitoring", title: "Review recurring workflow health from authorized evidence",
    industry: "Managed automation and scoped support", trigger: "Scheduled performance review or reported incident.",
    inputs: "Approved run expectations, aggregated execution evidence, exception log and executed support terms.", output: "Source-linked run, failure and cost review.",
    steps: ["Reconcile expected and observed runs.", "Flag missing evidence and cause categories.", "Agree next remediation, owner and due date."],
    dependency: "Authorized evidence export or reviewed manual records.", approval: "Operator reviews proposed remediation. Production changes require separate authorization.",
    effort: "M. Scope sources and monitoring cadence.", support: "Confirm included monthly review and incident expectations.", expenses: "Confirm any telemetry exports or licensed monitoring.",
    exception: "Mark missing telemetry and uncertain attribution. Escalate unresolved incidents.", duplicate: "Use one record per expected run ID and track retries under it.",
    acceptance: "Reviewed totals distinguish missing, failed and successful runs with sources.", tests: ["No source", "Multiple retries", "Off-hours incident"],
    recovery: "Run the approved manual check while provider evidence is unavailable.", handoff: "Provide runbook for evidence collection, escalation and offboarding.",
    monitoring: "Review success rates and timed incidents by severity.", kpi: "reliable-runs",
  }, {
    id: "review-executive-ai-roadmap", sizingId: "29", readiness: "Owner authorization", serviceId: "fractional-ai-leadership", title: "Run the executive roadmap and decision review",
    industry: "SMBs with multiple AI or digital workstreams", trigger: "Agreed executive advisory review date.",
    inputs: "Accepted roadmap, committee decisions, vendor spend and current outcome measurement records.", output: "Reviewed decisions, dependencies, and actions due next period.",
    steps: ["Compare milestones and KPIs against accepted versions.", "Review costs, risks and competing opportunities.", "Capture decisions and assign next review dates."],
    dependency: "Approved decision and measurement records with assigned owners.", approval: "Client decision owner approves investments and scope changes.",
    effort: "Individually quote strategic cadence and advisory effort.", support: "Track meeting cadence, used advisory hours and review actions.", expenses: "Record third-party vendor costs and approvals separately.",
    exception: "Escalate uncertainty or capacity constraints. Keep decision open until authorized.", duplicate: "Use a stable decision ID and link subsequent amendments.",
    acceptance: "Each recommendation has evidence, an accountable owner and a measurable success criterion.", tests: ["Deferred decision", "Scope expansion", "KPI with missing baseline"],
    recovery: "Retain the previous accepted roadmap and document selected changes.", handoff: "Provide the client with the decision log and next period responsibilities.",
    monitoring: "Track roadmap delivery, decisions implemented and observed strategic outcomes.", kpi: "roadmap-delivery",
  },
];

const serviceControls = new Map(specifications.map(spec => [spec.serviceId, spec]));
const catalog = [...specifications, ...workflowProcedures.map(procedure => {
  const controls = serviceControls.get(procedure.serviceId);
  if (!controls) throw new Error("Missing service controls for " + procedure.id);
  return {...controls, ...procedure, exception: procedure.recovery, handoff: "Review the following acceptance criterion with the assigned owner: " + procedure.acceptance};
})];

export const workflowSpecifications = catalog.map(spec => {
  const sizing = workflowEstimateCatalog.find(item => item.id === spec.sizingId);
  if (!sizing) throw new Error("Unknown sizing reference for " + spec.id);
  return {difficulty: sizing.difficulty,
  ...spec, version: 1, status: "implementation specification" as const, candidates: workflowCandidates(spec.serviceId),
  metric: kpiRegistry.find(metric => metric.id === spec.kpi)?.name ?? spec.kpi,
  };
});
