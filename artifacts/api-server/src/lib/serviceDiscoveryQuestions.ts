export const discoveryQuestionsByService: Record<string, string[]> = {
  "ai-readiness": [
    "How many processes and systems are in scope, and who owns each?",
    "Which access reviews or redacted samples can substantiate a baseline?",
    "Which capability gap must close before the first pilot?",
  ],
  "workflow-engineering": [
    "How many cases and exceptions occur per week, and how long does each handoff take?",
    "Which system records completion, and who handles failed or duplicate cases?",
    "What turnaround and error rate would the operator accept?",
  ],
  "context-engineering": [
    "Which source owners resolve contradictions, and how frequently do sources change?",
    "Which roles may retrieve each source, and what must stay outside the context?",
    "Which representative questions and citations will establish acceptable accuracy?",
  ],
  "agentic-automation": [
    "How often does this task run, and what is the current review cost per case?",
    "Which tools may the agent read or modify, and who approves each external action?",
    "Which exceptions stop the run, and how will the owner verify recovery?",
  ],
  "custom-tools": [
    "Which roles use the tool, for how many transactions and at what current handling cost?",
    "Which interfaces, identity provider and test environment can the owner authorize?",
    "Which end-to-end task and failure case must pass before handoff?",
  ],
  "digital-transformation": [
    "How many visitors become inquiries, appointments or sales in each channel?",
    "Who owns the site, analytics, CRM and follow-up queue, and which data may flow between them?",
    "Which conversion event, response time and migration checks define success?",
  ],
  "knowledge-management": [
    "How many documents change each month, and how long does finding a verified answer take?",
    "Who owns the canonical copy, access groups, retention decision and approval?",
    "Which retrieval tests will demonstrate freshness, citations and permitted access?",
  ],
  "ai-governance": [
    "Which AI use cases and vendors need review, and what is the team's current review workload?",
    "Who can authorize data use, approve risky actions and revoke access?",
    "Which evidence demonstrates a control is operating and which exceptions require escalation?",
  ],
  "ai-training": [
    "How many learners in each role need training, and what time can they allocate?",
    "Which tools and examples are approved, and who reviews practice outputs?",
    "What observed task will demonstrate competency at the agreed follow-up?",
  ],
  "voice-ai": [
    "How many inbound calls arrive by intent and hour, and how much staff time do they take?",
    "Who owns routing, consent, approved scripts, recording and live escalation?",
    "Which synthetic calls must reach a person or fallback before the inbound pilot is approved?",
  ],
  "performance-monitoring": [
    "How many runs are expected, what do they cost, and how are missed runs recognized?",
    "Which telemetry may be accessed, and who owns severity, coverage hours and remediation approval?",
    "Which failure, recovery and cost thresholds will the owner review each period?",
  ],
  "fractional-ai-leadership": [
    "Which investments, recurring vendor spend and executive decisions need review each period?",
    "Who owns budgets and roadmap decisions, and which financial information may be reviewed?",
    "What decision cadence, advisory allocation and measurable strategic outcomes define success?",
  ],
};
