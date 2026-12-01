export const workflowProcedures = [
  {
    "id": "log-a-website-inquiry-in-the-lead-ledger",
    "sizingId": "01",
    "serviceId": "workflow-engineering",
    "title": "Log a website inquiry in the lead ledger",
    "industry": "Local services",
    "trigger": "Form submission receipt",
    "inputs": "Form ID, submission time, contact preference",
    "steps": [
      "Verify required fields and spam disposition",
      "Map the submission to a ledger row",
      "Reconcile the receipt to the saved row"
    ],
    "output": "Reconciled lead row with source receipt and disposition",
    "duplicate": "Reconcile by Submission ID before retrying.",
    "tests": [
      "Spam",
      "duplicate receipt",
      "ledger outage"
    ],
    "acceptance": "A retry produces one row and quarantined spam produces none",
    "recovery": "Return to manual intake and reconcile the last receipt"
  },
  {
    "id": "match-a-new-inquiry-to-a-crm-contact",
    "sizingId": "02",
    "serviceId": "custom-tools",
    "title": "Match a new inquiry to a CRM contact",
    "industry": "Professional services",
    "trigger": "Inquiry clears form validation",
    "inputs": "Contact address, client matching policy and existing contact export",
    "steps": [
      "Normalize approved fields",
      "Compare exact and ambiguous matches",
      "Stage a create or link decision"
    ],
    "output": "Proposed contact match with ambiguity flags",
    "duplicate": "Reconcile by CRM tenant and submission ID before retrying.",
    "tests": [
      "Shared phone",
      "missing email",
      "concurrent edit"
    ],
    "acceptance": "Two people sharing a phone remain separate until review",
    "recovery": "Discard the staged match and restore the original CRM link"
  },
  {
    "id": "calibrate-lead-qualification-on-reviewed-examples",
    "sizingId": "03",
    "serviceId": "context-engineering",
    "title": "Calibrate lead qualification on reviewed examples",
    "industry": "Sales teams",
    "trigger": "Qualification rubric changes",
    "inputs": "Redacted inquiries, adjudicated labels and disqualifiers",
    "steps": [
      "Separate calibration and holdout sets",
      "Score against explicit criteria",
      "Review false positives against threshold"
    ],
    "output": "Holdout confusion matrix and unresolved cases",
    "duplicate": "Reconcile by Rubric revision and example ID before retrying.",
    "tests": [
      "Unknown service",
      "threshold tie",
      "conflicting facts"
    ],
    "acceptance": "Incomplete evidence causes abstention and holdout counts reconcile",
    "recovery": "Reinstate the prior rubric and rescore held cases"
  },
  {
    "id": "build-a-reviewed-public-prospect-evidence-queue",
    "sizingId": "04",
    "serviceId": "agentic-automation",
    "title": "Build a reviewed public prospect evidence queue",
    "industry": "Local services",
    "trigger": "Research owner chooses a territory",
    "inputs": "Allowed official sites, approved territory, suppression list and budget",
    "steps": [
      "Check source permissions",
      "Record dated business observations",
      "Deduplicate and flag unsupported claims"
    ],
    "output": "Private queue of sourced business observations",
    "duplicate": "Reconcile by Business domain and observation type before retrying.",
    "tests": [
      "Blocked URL",
      "suppressed business",
      "stale observation"
    ],
    "acceptance": "An unavailable source yields a gap and a suppressed business stays excluded",
    "recovery": "Pause collection and review existing evidence manually"
  },
  {
    "id": "ground-an-inbound-chat-intake-draft-in-approved-services",
    "sizingId": "05",
    "serviceId": "knowledge-management",
    "title": "Ground an inbound chat intake draft in approved services",
    "industry": "Home services",
    "trigger": "A visitor asks what the business offers",
    "inputs": "Approved service descriptions, availability policies and escalation contact",
    "steps": [
      "Match question to an approved passage",
      "Show current cited text",
      "Escalate uncertain requests to the named contact"
    ],
    "output": "Cited answer draft or human escalation",
    "duplicate": "Reconcile by Conversation turn and source revision before retrying.",
    "tests": [
      "Unlisted service",
      "stale fee",
      "conflicting hours"
    ],
    "acceptance": "Unsupported pricing questions are held for review",
    "recovery": "Retire the affected FAQ revision and return to staffed chat"
  },
  {
    "id": "prepare-a-missed-inbound-call-for-callback-review",
    "sizingId": "06",
    "serviceId": "voice-ai",
    "title": "Prepare a missed inbound call for callback review",
    "industry": "Trades",
    "trigger": "An authorized pilot records a missed inbound call",
    "inputs": "Synthetic call disposition, consent and business hours",
    "steps": [
      "Check inbound origin",
      "Compare permitted contact times",
      "Present an internal callback task"
    ],
    "output": "Callback review item with permitted timing",
    "duplicate": "Reconcile by Provider call ID before retrying.",
    "tests": [
      "Private number",
      "repeat call",
      "outside business hours"
    ],
    "acceptance": "No callable task appears for a withheld number or opt-out",
    "recovery": "Disable task preparation and return the call ledger to dispatch"
  },
  {
    "id": "draft-an-introduction-from-verified-business-observations",
    "sizingId": "07",
    "serviceId": "context-engineering",
    "title": "Draft an introduction from verified business observations",
    "industry": "Consultancies",
    "trigger": "Research reviewer approves drafting",
    "inputs": "Dated observation, approved offer and suppression status",
    "steps": [
      "Select an evidenced observation",
      "Draft a specific introduction",
      "Show cited claims to the reviewing sender"
    ],
    "output": "Unsent draft with reviewer disposition",
    "duplicate": "Reconcile by Campaign, business and offer revision before retrying.",
    "tests": [
      "Stale observation",
      "missing permission",
      "wrong business"
    ],
    "acceptance": "Unsupported personalization is excluded and suppression holds the draft",
    "recovery": "Withdraw the draft and restart from reviewed evidence"
  },
  {
    "id": "review-eligibility-for-a-proposed-crm-sequence",
    "sizingId": "08",
    "serviceId": "ai-governance",
    "title": "Review eligibility for a proposed CRM sequence",
    "industry": "Sales teams",
    "trigger": "Campaign owner proposes enrollment",
    "inputs": "Approved consent basis, suppression and enrollment export",
    "steps": [
      "Reconcile restrictions across sources",
      "Check frequency and timezone",
      "Present eligibility and next review date"
    ],
    "output": "Enrollment decisions with documented exclusions",
    "duplicate": "Reconcile by Campaign and contact ID before retrying.",
    "tests": [
      "Late opt-out",
      "frequency cap",
      "prior enrollment"
    ],
    "acceptance": "An opt-out following draft approval blocks enrollment on recheck",
    "recovery": "Hold the batch and reconcile prior enrollments with the CRM owner"
  },
  {
    "id": "prepare-a-manual-professional-network-research-brief",
    "sizingId": "09",
    "serviceId": "workflow-engineering",
    "title": "Prepare a manual professional-network research brief",
    "industry": "Recruiting and consulting",
    "trigger": "Owner nominates a company",
    "inputs": "Authorized public company materials and target role criteria",
    "steps": [
      "Confirm the company identity",
      "Separate verified role facts from inference",
      "Queue the source-backed note"
    ],
    "output": "Company and role brief for manual review",
    "duplicate": "Reconcile by Company, role and research date before retrying.",
    "tests": [
      "Namesake company",
      "outdated role",
      "inaccessible source"
    ],
    "acceptance": "Ambiguous employees remain unidentified and no network action occurs",
    "recovery": "Withdraw the note and recheck the company manually"
  },
  {
    "id": "review-duplicate-prospect-identities-before-import",
    "sizingId": "10",
    "serviceId": "custom-tools",
    "title": "Review duplicate prospect identities before import",
    "industry": "Sales teams",
    "trigger": "A contact file is staged",
    "inputs": "Source record IDs, business addresses and suppression keys",
    "steps": [
      "Normalize without merging on names",
      "Compare restricted identity clusters",
      "Record reviewed import decisions"
    ],
    "output": "Import review sheet and preserved restrictions",
    "duplicate": "Reconcile by Source record and import batch before retrying.",
    "tests": [
      "Shared mailbox",
      "domain change",
      "conflicting opt-out"
    ],
    "acceptance": "Shared mailboxes retain suppression and disputed identities remain separate",
    "recovery": "Restore the staged import and review disputed clusters"
  },
  {
    "id": "schedule-an-internal-follow-up-task-after-review",
    "sizingId": "11",
    "serviceId": "workflow-engineering",
    "title": "Schedule an internal follow-up task after review",
    "industry": "Professional services",
    "trigger": "An owner records a permitted follow-up date",
    "inputs": "Owner timezone, last interaction and hold flags",
    "steps": [
      "Recheck reply and suppression status",
      "Convert due time to owner timezone",
      "Create one internal reminder"
    ],
    "output": "Owned reminder linked to the agreed date",
    "duplicate": "Reconcile by Contact and due date before retrying.",
    "tests": [
      "Late reply",
      "timezone rollover",
      "owner transfer"
    ],
    "acceptance": "A reply cancels eligibility and replay creates one reminder",
    "recovery": "Withdraw pending reminders and use the original task list"
  },
  {
    "id": "prepare-a-social-calendar-from-approved-campaign-material",
    "sizingId": "13",
    "serviceId": "context-engineering",
    "title": "Prepare a social calendar from approved campaign material",
    "industry": "Retail and creative teams",
    "trigger": "A planning period opens",
    "inputs": "Approved offers, asset rights, deadlines and brand guide",
    "steps": [
      "Group offers by audience and week",
      "Draft channel-specific posts",
      "Route expired rights to review"
    ],
    "output": "Draft calendar with asset rights and expiry",
    "duplicate": "Reconcile by Campaign, channel and slot before retrying.",
    "tests": [
      "Expired offer",
      "missing rights",
      "overlap"
    ],
    "acceptance": "An expired promotion or unlicensed asset cannot enter a publish-ready slot",
    "recovery": "Withdraw affected slots and restore the approved calendar"
  },
  {
    "id": "turn-approved-long-form-material-into-channel-drafts",
    "sizingId": "14",
    "serviceId": "workflow-engineering",
    "title": "Turn approved long-form material into channel drafts",
    "industry": "Creators",
    "trigger": "A source article is approved",
    "inputs": "Source revision, author permissions and channel limits",
    "steps": [
      "Identify sourced sections",
      "Produce channel-length excerpts",
      "Verify quotation and attribution against the original"
    ],
    "output": "Channel drafts linked to original sections",
    "duplicate": "Reconcile by Source, section and channel before retrying.",
    "tests": [
      "Withdrawn article",
      "misquote",
      "length violation"
    ],
    "acceptance": "A changed section invalidates the drafts derived from it",
    "recovery": "Withdraw affected drafts by source revision"
  },
  {
    "id": "review-customer-eligibility-for-feedback-requests",
    "sizingId": "15",
    "serviceId": "ai-governance",
    "title": "Review customer eligibility for feedback requests",
    "industry": "Local services",
    "trigger": "A completed job enters the review window",
    "inputs": "Closure record, contact permission and platform rules",
    "steps": [
      "Apply a consistent eligibility rule",
      "Remove suppressed contacts",
      "Stage the batch with exclusion reasons"
    ],
    "output": "Reviewed eligibility batch and audit reasons",
    "duplicate": "Reconcile by Job and feedback cycle before retrying.",
    "tests": [
      "Unhappy customer",
      "suppression",
      "duplicate job"
    ],
    "acceptance": "Satisfied and dissatisfied eligible customers use the same rule",
    "recovery": "Hold the batch and restore the last reviewed eligibility rule"
  },
  {
    "id": "prepare-a-local-listing-change-with-source-evidence",
    "sizingId": "16",
    "serviceId": "digital-transformation",
    "title": "Prepare a local listing change with source evidence",
    "industry": "Local retailers",
    "trigger": "Hours or services change",
    "inputs": "Approved hours, service area and verified listing owner",
    "steps": [
      "Compare current listing with approved policy",
      "Draft changed fields",
      "Route to the property owner"
    ],
    "output": "Reviewed listing change set and effective dates",
    "duplicate": "Reconcile by Property, date and field before retrying.",
    "tests": [
      "Holiday override",
      "changed location",
      "conflicting hours"
    ],
    "acceptance": "Conflicting hours prevent a publish-ready update",
    "recovery": "Restore prior details under property owner review"
  },
  {
    "id": "reconcile-monthly-marketing-exports",
    "sizingId": "17",
    "serviceId": "performance-monitoring",
    "title": "Reconcile monthly marketing exports",
    "industry": "Marketing teams",
    "trigger": "Reporting period closes",
    "inputs": "Channel exports, metric definitions and timezone",
    "steps": [
      "Check source coverage",
      "Aggregate comparable metrics separately",
      "Annotate missing days and definition changes"
    ],
    "output": "Source-separated performance summary",
    "duplicate": "Reconcile by Source, property, month and metric before retrying.",
    "tests": [
      "Missing date",
      "timezone offset",
      "duplicate export"
    ],
    "acceptance": "Missing days remain unknown and paid reach is distinct from organic",
    "recovery": "Rebuild the period from frozen source exports"
  },
  {
    "id": "triage-search-visibility-issues-for-service-pages",
    "sizingId": "18",
    "serviceId": "digital-transformation",
    "title": "Triage search visibility issues for service pages",
    "industry": "Local practices",
    "trigger": "Owner requests a visibility review",
    "inputs": "Public URLs, sitemap and approved GSC evidence",
    "steps": [
      "Map each page to intent",
      "Check indexability and canonical target",
      "Rank verified issues by impact and owner"
    ],
    "output": "Page issue register with evidence and owners",
    "duplicate": "Reconcile by Canonical URL and issue type before retrying.",
    "tests": [
      "Redirect chain",
      "blocked page",
      "missing GSC sample"
    ],
    "acceptance": "Redirected pages group under the destination and missing coverage is labeled",
    "recovery": "Restore the previous assessment and recheck the affected URLs"
  },
  {
    "id": "classify-approved-inbox-items-into-review-queues",
    "sizingId": "19",
    "serviceId": "agentic-automation",
    "title": "Classify approved inbox items into review queues",
    "industry": "Service businesses",
    "trigger": "Operator selects an authorized sample",
    "inputs": "Allowed excerpts, queue owners and sensitive-topic rules",
    "steps": [
      "Apply deterministic sensitivity holds",
      "Classify permitted messages",
      "Stage private drafts for review"
    ],
    "output": "Private triage queue and held cases",
    "duplicate": "Reconcile by Mailbox and message ID before retrying.",
    "tests": [
      "Restricted sender",
      "uncertain topic",
      "duplicate message"
    ],
    "acceptance": "Sensitive items reach a human without a generated reply",
    "recovery": "Pause classification and return cases to the manual inbox"
  },
  {
    "id": "extract-accountable-decisions-from-meeting-notes",
    "sizingId": "20",
    "serviceId": "workflow-engineering",
    "title": "Extract accountable decisions from meeting notes",
    "industry": "Professional services",
    "trigger": "Chair releases approved notes",
    "inputs": "Authorized minutes, roles, agreed dates and commitments",
    "steps": [
      "Distinguish decisions from suggestions",
      "Match named owners and deadlines",
      "Ask chair to resolve ambiguous assignments"
    ],
    "output": "Reviewed decision and action register",
    "duplicate": "Reconcile by Meeting ID and decision reference before retrying.",
    "tests": [
      "Unknown owner",
      "tentative date",
      "amended decision"
    ],
    "acceptance": "Unassigned suggestions stay open and amended deadlines retain history",
    "recovery": "Withdraw unapproved assignments and restore chair-reviewed notes"
  },
  {
    "id": "reconcile-appointment-reminder-eligibility",
    "sizingId": "21",
    "serviceId": "workflow-engineering",
    "title": "Reconcile appointment reminder eligibility",
    "industry": "Appointment businesses",
    "trigger": "A booking enters a reminder window",
    "inputs": "Booking state, timezone, consent and cancellation history",
    "steps": [
      "Reread the current occurrence",
      "Calculate permitted local reminder time",
      "Stage eligible bookings for review"
    ],
    "output": "Reminder eligibility list with local times",
    "duplicate": "Reconcile by Booking and occurrence before retrying.",
    "tests": [
      "Cancellation",
      "DST transition",
      "reschedule"
    ],
    "acceptance": "A reschedule yields precisely one current reminder candidate",
    "recovery": "Withdraw stale reminders and reconcile the scheduler"
  },
  {
    "id": "draft-a-scoped-estimate-from-consultation-inputs",
    "sizingId": "22",
    "serviceId": "custom-tools",
    "title": "Draft a scoped estimate from consultation inputs",
    "industry": "Trades and consulting",
    "trigger": "Consultant marks discovery ready",
    "inputs": "Quantities, expenses, exclusions and approved requirements",
    "steps": [
      "Map requirements to workstreams",
      "Calculate known costs",
      "Present optional items and missing inputs for review"
    ],
    "output": "Estimate draft with unresolved scope",
    "duplicate": "Reconcile by Intake revision and workstream before retrying.",
    "tests": [
      "Unknown hours",
      "optional part",
      "conflicting price"
    ],
    "acceptance": "Optional materials stay outside accepted scope pending explicit agreement",
    "recovery": "Retain prior estimate and withdraw disputed assumptions"
  },
  {
    "id": "extract-intake-document-fields-with-page-references",
    "sizingId": "23",
    "serviceId": "context-engineering",
    "title": "Extract intake document fields with page references",
    "industry": "Professional services",
    "trigger": "An approved document enters intake",
    "inputs": "Redacted document, field dictionary and access scope",
    "steps": [
      "Identify file version",
      "Extract required fields with locations",
      "Send uncertain values for verification"
    ],
    "output": "Referenced extraction table and missing fields",
    "duplicate": "Reconcile by File digest and field name before retrying.",
    "tests": [
      "Unreadable page",
      "conflicting value",
      "duplicate file"
    ],
    "acceptance": "Missing pages produce explicit gaps and duplicate uploads reuse the draft",
    "recovery": "Withdraw the extraction and have the owner read the cited pages"
  },
  {
    "id": "prepare-receipt-categories-for-accounting-review",
    "sizingId": "24",
    "serviceId": "workflow-engineering",
    "title": "Prepare receipt categories for accounting review",
    "industry": "Retail and trades",
    "trigger": "Bookkeeper imports a receipt batch",
    "inputs": "Receipt reference, currency, vendor and coding rules",
    "steps": [
      "Verify amount and currency",
      "Propose coding from reviewed mappings",
      "Isolate split and duplicate transactions"
    ],
    "output": "Draft coding sheet and duplicate holds",
    "duplicate": "Reconcile by Account and receipt ID before retrying.",
    "tests": [
      "Foreign currency",
      "split charge",
      "duplicate receipt"
    ],
    "acceptance": "A split stays separate and a repeated receipt counts once",
    "recovery": "Discard the draft and reconcile original statement entries"
  },
  {
    "id": "prepare-approved-faq-answers-for-support-staff",
    "sizingId": "25",
    "serviceId": "context-engineering",
    "title": "Prepare approved FAQ answers for support staff",
    "industry": "Professional services",
    "trigger": "Support agent requests an answer",
    "inputs": "Question, current FAQ, exclusions and escalation owner",
    "steps": [
      "Find the most specific approved answer",
      "Check exclusions",
      "Show supporting citations and unresolved questions"
    ],
    "output": "Policy-cited draft or escalation",
    "duplicate": "Reconcile by Case and FAQ revision before retrying.",
    "tests": [
      "Expired answer",
      "policy exception",
      "unknown fee"
    ],
    "acceptance": "An exception is escalated even when a generic FAQ matches",
    "recovery": "Retire the draft and return the case to its policy owner"
  },
  {
    "id": "coordinate-client-onboarding-dependencies",
    "sizingId": "26",
    "serviceId": "workflow-engineering",
    "title": "Coordinate client onboarding dependencies",
    "industry": "Consultancies",
    "trigger": "Accepted engagement reaches kickoff",
    "inputs": "Agreed scope, owners, access dependencies and milestones",
    "steps": [
      "Create items for agreed deliverables",
      "Order prerequisites",
      "Track blocked tasks and accountable owners"
    ],
    "output": "Owned onboarding checklist",
    "duplicate": "Reconcile by Agreement and kickoff item before retrying.",
    "tests": [
      "Missing grant",
      "scope amendment",
      "replayed completion"
    ],
    "acceptance": "Missing access blocks dependent work while independent tasks proceed",
    "recovery": "Pause affected tasks and restore the reviewed dependency list"
  },
  {
    "id": "turn-an-approved-sop-into-role-based-practice",
    "sizingId": "27",
    "serviceId": "ai-training",
    "title": "Turn an approved SOP into role-based practice",
    "industry": "Operations teams",
    "trigger": "An SOP revision is released",
    "inputs": "Current procedure, role matrix, practice cases and rubric",
    "steps": [
      "Identify decisions owned by the role",
      "Build a supervised exercise",
      "Score independent practice against required steps"
    ],
    "output": "Role-based exercise and remediation record",
    "duplicate": "Reconcile by SOP revision, role and skill before retrying.",
    "tests": [
      "Obsolete SOP",
      "missed escalation",
      "unavailable exercise"
    ],
    "acceptance": "A skipped escalation generates targeted remediation",
    "recovery": "Return learners to the approved SOP and revise the exercise"
  },
  {
    "id": "stage-inventory-replenishment-exceptions",
    "sizingId": "28",
    "serviceId": "custom-tools",
    "title": "Stage inventory replenishment exceptions",
    "industry": "Independent retailers",
    "trigger": "Stock export arrives",
    "inputs": "SKU, units on hand, incoming orders and reorder threshold",
    "steps": [
      "Validate location and units",
      "Subtract incoming stock",
      "Queue shortages for buyer review"
    ],
    "output": "Net shortage review list",
    "duplicate": "Reconcile by Location, SKU and stock revision before retrying.",
    "tests": [
      "Unit mismatch",
      "open order",
      "discontinued SKU"
    ],
    "acceptance": "Case-versus-unit conflicts are held and open orders reduce suggested need",
    "recovery": "Return to the source inventory snapshot for manual buying"
  },
  {
    "id": "validate-recurring-kpi-scorecards-against-source-totals",
    "sizingId": "29",
    "serviceId": "performance-monitoring",
    "title": "Validate recurring KPI scorecards against source totals",
    "industry": "Operations teams",
    "trigger": "Measurement period closes",
    "inputs": "KPI definitions, units, denominators and exports",
    "steps": [
      "Check period completeness",
      "Recompute ratios from source totals",
      "Flag denominator changes"
    ],
    "output": "Reviewed scorecard with coverage and comparability",
    "duplicate": "Reconcile by Metric version and period before retrying.",
    "tests": [
      "Zero denominator",
      "partial export",
      "definition change"
    ],
    "acceptance": "Unknown and zero denominators remain distinct",
    "recovery": "Withdraw the revision and recompute with approved definitions"
  },
  {
    "id": "review-crm-updates-before-writeback",
    "sizingId": "30",
    "serviceId": "ai-governance",
    "title": "Review CRM updates before writeback",
    "industry": "Sales teams",
    "trigger": "A correction reaches review",
    "inputs": "Current CRM version, proposed fields and approval evidence",
    "steps": [
      "Show field differences",
      "Recheck destination version",
      "Apply approved fields or return conflict"
    ],
    "output": "Versioned change decision and reconciliation receipt",
    "duplicate": "Reconcile by Record ID and reviewed change revision before retrying.",
    "tests": [
      "Concurrent edit",
      "replay",
      "rejected field"
    ],
    "acceptance": "A concurrent manual edit survives and retries do not duplicate updates",
    "recovery": "Cancel the patch and reconcile disputed fields with the owner"
  },
  {
    "id": "assemble-a-personal-daily-planning-brief",
    "sizingId": "31",
    "serviceId": "workflow-engineering",
    "title": "Assemble a personal daily planning brief",
    "industry": "Personal productivity",
    "trigger": "Individual requests a daily plan",
    "inputs": "Permitted commitments, priorities and available time",
    "steps": [
      "Exclude out-of-scope calendars",
      "Reserve fixed commitments",
      "Arrange flexible tasks within available time"
    ],
    "output": "Private daily brief and unscheduled tasks",
    "duplicate": "Reconcile by Individual and local planning date before retrying.",
    "tests": [
      "Conflict",
      "timezone change",
      "no free time"
    ],
    "acceptance": "Overlapping commitments and unplaced tasks remain visible",
    "recovery": "Withdraw the generated brief and refer to the unchanged source calendar"
  },
  {
    "id": "detect-personal-calendar-overlaps",
    "sizingId": "32",
    "serviceId": "custom-tools",
    "title": "Detect personal calendar overlaps",
    "industry": "Personal productivity",
    "trigger": "Owner selects a review period",
    "inputs": "Authorized event intervals, timezone and all-day rules",
    "steps": [
      "Expand requested occurrences",
      "Normalize start and end times",
      "Identify genuine overlaps without exposing private attendees"
    ],
    "output": "Owner-visible overlap register",
    "duplicate": "Reconcile by Calendar and occurrence pair before retrying.",
    "tests": [
      "Adjacent events",
      "canceled occurrence",
      "all-day event"
    ],
    "acceptance": "Adjacent events do not conflict and recurrence exceptions supersede the series",
    "recovery": "Rebuild the interval view from the authorized export"
  },
  {
    "id": "prepare-a-privacy-limited-household-activity-digest",
    "sizingId": "33",
    "serviceId": "ai-governance",
    "title": "Prepare a privacy-limited household activity digest",
    "industry": "Households",
    "trigger": "Guardian approves an activity update",
    "inputs": "Permitted schedule details, household roles and sharing scope",
    "steps": [
      "Extract authorized dates and venues",
      "Check each recipient's visibility",
      "Stage a minimal shared digest"
    ],
    "output": "Guardian-reviewed activity list",
    "duplicate": "Reconcile by Activity source and occurrence before retrying.",
    "tests": [
      "Private note",
      "revoked permission",
      "reschedule"
    ],
    "acceptance": "Private information about a child never enters the shared digest",
    "recovery": "Withdraw the digest and reissue only guardian-approved details"
  },
  {
    "id": "compile-an-itinerary-from-confirmed-reservations",
    "sizingId": "34",
    "serviceId": "workflow-engineering",
    "title": "Compile an itinerary from confirmed reservations",
    "industry": "Personal productivity",
    "trigger": "Traveler requests a trip packet",
    "inputs": "Confirmed segments, local times and packing constraints",
    "steps": [
      "Order confirmed segments",
      "Check connections across timezones",
      "Flag unconfirmed legs and assemble packing needs"
    ],
    "output": "Confirmed itinerary and outstanding gaps",
    "duplicate": "Reconcile by Booking and segment before retrying.",
    "tests": [
      "Overnight flight",
      "changed segment",
      "missing confirmation"
    ],
    "acceptance": "Arrival dates use the destination timezone and tentative legs stay provisional",
    "recovery": "Rebuild from current confirmations and flag superseded segments"
  },
  {
    "id": "prepare-personal-bill-reminders-from-statements",
    "sizingId": "35",
    "serviceId": "custom-tools",
    "title": "Prepare personal bill reminders from statements",
    "industry": "Households",
    "trigger": "Reviewed statement is added",
    "inputs": "Issuer alias, statement period, due date and payment status",
    "steps": [
      "Verify statement date",
      "Distinguish pending autopay from paid status",
      "Prepare one reminder for review"
    ],
    "output": "Reviewed reminders by statement period",
    "duplicate": "Reconcile by Issuer alias and statement period before retrying.",
    "tests": [
      "Corrected statement",
      "pending autopay",
      "missing date"
    ],
    "acceptance": "Corrections replace reminders and no payment is initiated",
    "recovery": "Retire the stale reminder and refer to the original statement"
  },
  {
    "id": "organize-shared-household-task-ownership",
    "sizingId": "36",
    "serviceId": "workflow-engineering",
    "title": "Organize shared household task ownership",
    "industry": "Households",
    "trigger": "Household planning review starts",
    "inputs": "Consenting participants, task recurrence and visibility",
    "steps": [
      "Confirm who may see each task",
      "Resolve conflicting assignments",
      "Generate a reviewed checklist"
    ],
    "output": "Consent-scoped household checklist",
    "duplicate": "Reconcile by Household, task and occurrence before retrying.",
    "tests": [
      "Departing member",
      "skipped recurrence",
      "private task"
    ],
    "acceptance": "A private task stays private and skipped occurrences preserve future tasks",
    "recovery": "Restore the reviewed roster and prior assignments"
  },
  {
    "id": "prepare-replies-to-website-contact-requests",
    "sizingId": "37",
    "serviceId": "context-engineering",
    "title": "Prepare replies to website contact requests",
    "industry": "Local services",
    "trigger": "A valid public inquiry arrives",
    "inputs": "Inquiry, contact choice, permitted FAQ and consent",
    "steps": [
      "Verify contact channel",
      "Draft from approved facts",
      "Attach unresolved questions for review"
    ],
    "output": "Unsent reply in the review queue",
    "duplicate": "Reconcile by Submission and draft revision before retrying.",
    "tests": [
      "Spam",
      "disallowed channel",
      "missing FAQ"
    ],
    "acceptance": "Missing consent holds the request and no draft is sent",
    "recovery": "Withdraw the draft and route the inquiry to manual review"
  },
  {
    "id": "review-restricted-form-fields-before-crm-handoff",
    "sizingId": "38",
    "serviceId": "ai-governance",
    "title": "Review restricted form fields before CRM handoff",
    "industry": "Professional practices",
    "trigger": "A form requests CRM handoff",
    "inputs": "Field allowlist, consent, destination and record version",
    "steps": [
      "Strip out-of-purpose fields",
      "Present proposed payload to reviewer",
      "Reconcile approved handoff against receipt"
    ],
    "output": "Allowlisted handoff and reconciliation record",
    "duplicate": "Reconcile by Submission and mapping revision before retrying.",
    "tests": [
      "Sensitive free text",
      "revocation",
      "repeat request"
    ],
    "acceptance": "Restricted fields stay out of CRM and rejected payloads create no row",
    "recovery": "Withdraw the payload and reconcile only approved fields"
  },
  {
    "id": "build-a-conditional-quote-questionnaire",
    "sizingId": "39",
    "serviceId": "custom-tools",
    "title": "Build a conditional quote questionnaire",
    "industry": "Home services",
    "trigger": "Visitor selects a service",
    "inputs": "Catalog, coverage rules, required fields and routing owner",
    "steps": [
      "Render branch-specific questions",
      "Clear obsolete answers after branch changes",
      "Stage the validated request"
    ],
    "output": "Quote request containing applicable answers",
    "duplicate": "Reconcile by Submission and service revision before retrying.",
    "tests": [
      "Service change",
      "conflicting answers",
      "incomplete request"
    ],
    "acceptance": "Changing from repair to installation removes stale repair responses",
    "recovery": "Restore previous branching and route complete pending requests manually"
  },
  {
    "id": "integrate-accessible-office-specific-booking",
    "sizingId": "40",
    "serviceId": "digital-transformation",
    "title": "Integrate accessible office-specific booking",
    "industry": "Appointment businesses",
    "trigger": "A booking change reaches review",
    "inputs": "Approved office target, hours, fallback and access criteria",
    "steps": [
      "Check service and office destination",
      "Exercise keyboard and mobile transitions",
      "Provide fallback for provider failure"
    ],
    "output": "Verified booking route and fallback",
    "duplicate": "Reconcile by Service page, venue and booking target before retrying.",
    "tests": [
      "Keyboard-only visit",
      "provider unavailable",
      "wrong office"
    ],
    "acceptance": "An unavailable embed still permits an appointment request",
    "recovery": "Restore previous booking link and fallback contact"
  },
  {
    "id": "review-testimonial-publication-permission",
    "sizingId": "41",
    "serviceId": "ai-governance",
    "title": "Review testimonial publication permission",
    "industry": "Local businesses",
    "trigger": "A testimonial is proposed",
    "inputs": "Exact quote, consent, attribution scope and expiry",
    "steps": [
      "Verify wording and approved channels",
      "Check expiry or revocation",
      "Prepare permitted display and withdrawal reference"
    ],
    "output": "Approved display text and custody reference",
    "duplicate": "Reconcile by Permission record and quote revision before retrying.",
    "tests": [
      "Revocation",
      "edited quote",
      "unapproved attribution"
    ],
    "acceptance": "Changing the quote requires renewed review and revocation removes eligibility",
    "recovery": "Withdraw display from approved targets and log confirmation"
  },
  {
    "id": "verify-conversion-events-on-service-pages",
    "sizingId": "42",
    "serviceId": "digital-transformation",
    "title": "Verify conversion events on service pages",
    "industry": "Local businesses",
    "trigger": "CTA or form enters release QA",
    "inputs": "Event plan, consent states, synthetic submissions and approved property",
    "steps": [
      "Map events to actual completed actions",
      "Test opt-out and retries",
      "Compare accepted events to confirmed receipts"
    ],
    "output": "Verified conversion dictionary and reconciliation",
    "duplicate": "Reconcile by Submission and event name before retrying.",
    "tests": [
      "Consent denied",
      "failed form",
      "double-click"
    ],
    "acceptance": "A failed form creates no success event and excludes personal fields",
    "recovery": "Disable affected tags and reconcile definitions before reporting"
  },
  {
    "id": "reconcile-inquiry-sources-to-private-attribution",
    "sizingId": "43",
    "serviceId": "custom-tools",
    "title": "Reconcile inquiry sources to private attribution",
    "industry": "Small sales teams",
    "trigger": "Owner requests source reporting",
    "inputs": "UTM allowlist, intake IDs, definitions and permitted exports",
    "steps": [
      "Normalize categories",
      "Join with stable intake keys",
      "Report unknown and conflicting joins"
    ],
    "output": "Private attribution report with coverage",
    "duplicate": "Reconcile by Intake and attribution revision before retrying.",
    "tests": [
      "Conflicting UTM",
      "missing key",
      "duplicate session"
    ],
    "acceptance": "Duplicate visits do not inflate lead counts or expose private IDs",
    "recovery": "Withdraw disputed joins and classify them as unknown"
  },
  {
    "id": "reconcile-customer-lifecycle-transitions-across-systems",
    "sizingId": "44",
    "serviceId": "workflow-engineering",
    "title": "Reconcile customer lifecycle transitions across systems",
    "industry": "Professional services",
    "trigger": "An authorized lifecycle change occurs",
    "inputs": "Source and destination IDs, versions and transition policy",
    "steps": [
      "Map allowed transitions",
      "Check versions on both sides",
      "Reconcile partial writes before accepting the new state"
    ],
    "output": "Transition register and unresolved writes",
    "duplicate": "Reconcile by System pair and transition event before retrying.",
    "tests": [
      "Interrupted second write",
      "stale state",
      "event replay"
    ],
    "acceptance": "Processing resumes at the missing step without a repeated side effect",
    "recovery": "Pause updates and repair the missing transition from the event log"
  },
  {
    "id": "build-permission-aware-cited-knowledge-search",
    "sizingId": "45",
    "serviceId": "knowledge-management",
    "title": "Build permission-aware cited knowledge search",
    "industry": "Professional teams",
    "trigger": "Employee asks a policy question",
    "inputs": "Approved index, access groups, source revisions and test cases",
    "steps": [
      "Filter source documents before retrieval",
      "Attach page-level citations",
      "Abstain on conflicting evidence"
    ],
    "output": "Authorized search results or abstention",
    "duplicate": "Reconcile by Evaluation case and index revision before retrying.",
    "tests": [
      "Revoked group",
      "obsolete source",
      "contradiction"
    ],
    "acceptance": "Restricted documents appear in neither answer nor citations",
    "recovery": "Remove affected index generation and return to approved lookup"
  },
  {
    "id": "coordinate-bounded-research-and-evidence-review",
    "sizingId": "46",
    "serviceId": "agentic-automation",
    "title": "Coordinate bounded research and evidence review",
    "industry": "Consultancies",
    "trigger": "Researcher approves question and budget",
    "inputs": "Permitted sources, evidence rubric, question and budget",
    "steps": [
      "Collect sourced findings",
      "Independently review each claim",
      "Stop at budget or evidence boundaries"
    ],
    "output": "Reviewed brief with claim-level uncertainty",
    "duplicate": "Reconcile by Research case, claim and source before retrying.",
    "tests": [
      "Unverified claim",
      "repeated URL",
      "budget exhaustion"
    ],
    "acceptance": "Unsupported claims stay unverified and exhausted budgets stop reads",
    "recovery": "Stop collection and preserve reviewed claims for manual completion"
  },
  {
    "id": "design-a-version-aware-legacy-data-adapter",
    "sizingId": "47",
    "serviceId": "custom-tools",
    "title": "Design a version-aware legacy data adapter",
    "industry": "Service operators",
    "trigger": "Client approves one legacy exchange",
    "inputs": "Redacted sample, schema versions, keys and field map",
    "steps": [
      "Parse declared format",
      "Validate types and stable keys",
      "Reconcile staged rows to source totals"
    ],
    "output": "Versioned mapping and rejected-record report",
    "duplicate": "Reconcile by Source, schema version and record ID before retrying.",
    "tests": [
      "Unknown schema",
      "invalid type",
      "replayed export"
    ],
    "acceptance": "Unknown versions quarantine and repeat exports produce identical records",
    "recovery": "Restore the approved mapping and preserve rejected source records"
  },
  {
    "id": "reconcile-financial-performance-evidence",
    "sizingId": "48",
    "serviceId": "performance-monitoring",
    "title": "Reconcile financial performance evidence",
    "industry": "Small businesses",
    "trigger": "Accounting period opens for review",
    "inputs": "Transaction references, currency, event types and corrections",
    "steps": [
      "Group economic events",
      "Reconcile receipts and reversals",
      "Identify incomplete coverage before attribution"
    ],
    "output": "Reviewed register with reversals and coverage",
    "duplicate": "Reconcile by Account, source record and event type before retrying.",
    "tests": [
      "Partial refund",
      "duplicate receipt",
      "unverified period"
    ],
    "acceptance": "Refunds reverse the correct event and incomplete periods show partial coverage",
    "recovery": "Append a reviewed correction to disputed inclusion"
  },
  {
    "id": "track-missed-runs-against-an-expected-schedule",
    "sizingId": "49",
    "serviceId": "performance-monitoring",
    "title": "Track missed runs against an expected schedule",
    "industry": "Managed operations",
    "trigger": "A review window closes",
    "inputs": "Approved schedule, run IDs, retry lineage and maintenance periods",
    "steps": [
      "Construct expected occurrences",
      "Match attempts to each occurrence",
      "Separate misses from planned exclusions"
    ],
    "output": "Expected versus observed run report",
    "duplicate": "Reconcile by Schedule revision and expected occurrence before retrying.",
    "tests": [
      "Delayed retry",
      "planned outage",
      "missing logs"
    ],
    "acceptance": "A successful retry counts as one recovery and missing evidence stays unknown",
    "recovery": "Restore prior schedule expectations and verify manually"
  },
  {
    "id": "rehearse-customer-owned-release-and-rollback",
    "sizingId": "50",
    "serviceId": "ai-governance",
    "title": "Rehearse customer-owned release and rollback",
    "industry": "Managed operations",
    "trigger": "Owner proposes a workflow release",
    "inputs": "Approved versions, environment IDs, rollback authority and evidence",
    "steps": [
      "Snapshot active settings",
      "Test the candidate in the approved environment",
      "Restore the prior revision and reconcile pending work"
    ],
    "output": "Release rehearsal and recovery record",
    "duplicate": "Reconcile by Environment and release version before retrying.",
    "tests": [
      "Interrupted release",
      "failed recovery",
      "queued work"
    ],
    "acceptance": "Recovery restores prior settings and retains unprocessed work for review",
    "recovery": "Reinstate the reviewed snapshot and reconcile the queue before reopening"
  },
  {
    "id": "establish-system-ownership-for-critical-operations",
    "sizingId": "47",
    "serviceId": "ai-readiness",
    "title": "Establish system ownership for critical operations",
    "industry": "Local businesses",
    "trigger": "System inventory review opens",
    "inputs": "System list, owner attestations and continuity contacts",
    "steps": [
      "Match systems to accountable roles",
      "Confirm backup ownership",
      "Assign ownerless systems for remediation"
    ],
    "output": "Ownership register with unresolved gaps",
    "duplicate": "Reconcile by System and assessment period before retrying.",
    "tests": [
      "Shared login",
      "absent owner",
      "transfer"
    ],
    "acceptance": "A shared login alone cannot establish ownership",
    "recovery": "Reopen disputed ownership and restore verified contacts"
  },
  {
    "id": "profile-data-quality-before-automation",
    "sizingId": "23",
    "serviceId": "ai-readiness",
    "title": "Profile data quality before automation",
    "industry": "Retail operations",
    "trigger": "A pilot requires a new export",
    "inputs": "Redacted field sample, dictionary and population size",
    "steps": [
      "Measure missingness by field",
      "Identify type and uniqueness defects",
      "Assign remediation before pilot use"
    ],
    "output": "Field quality report with sample size",
    "duplicate": "Reconcile by Dataset revision and field before retrying.",
    "tests": [
      "Blank number",
      "true zero",
      "duplicate key"
    ],
    "acceptance": "Blank, zero and malformed values reconcile to distinct counts",
    "recovery": "Exclude defective fields and profile the corrected export"
  },
  {
    "id": "measure-process-variation-across-staff-handoffs",
    "sizingId": "29",
    "serviceId": "ai-readiness",
    "title": "Measure process variation across staff handoffs",
    "industry": "Trades",
    "trigger": "A repeated service job enters assessment",
    "inputs": "Timed cases, handoff roles, exceptions and volumes",
    "steps": [
      "Trace comparable cases",
      "Separate labor from queue time",
      "Locate the handoff responsible for delays"
    ],
    "output": "Comparable process map and time study",
    "duplicate": "Reconcile by Case sample and handoff point before retrying.",
    "tests": [
      "Waiting only",
      "missing endpoint",
      "atypical volume"
    ],
    "acceptance": "Queue time is reported separately and small samples retain limitations",
    "recovery": "Exclude incomparable cases and return to the original sample"
  },
  {
    "id": "inventory-ai-usage-by-business-function",
    "sizingId": "27",
    "serviceId": "ai-readiness",
    "title": "Inventory AI usage by business function",
    "industry": "Professional services",
    "trigger": "Adoption assessment starts",
    "inputs": "Voluntary inventory, purpose, licenses and policy owner",
    "steps": [
      "Map declared use to business functions",
      "Check against approved use",
      "Assign unresolved cases for review"
    ],
    "output": "Authorized use inventory and open questions",
    "duplicate": "Reconcile by Function, tool and purpose before retrying.",
    "tests": [
      "Unknown license",
      "duplicate name",
      "unclear use"
    ],
    "acceptance": "Unknown approval remains an open review item",
    "recovery": "Withdraw disputed classifications and return them to the policy owner"
  },
  {
    "id": "verify-pilot-recovery-readiness",
    "sizingId": "50",
    "serviceId": "ai-readiness",
    "title": "Verify pilot recovery readiness",
    "industry": "Managed operations",
    "trigger": "Sponsor requests pilot readiness sign-off",
    "inputs": "Dependency list, recovery instructions and fallback owner",
    "steps": [
      "Name the manual fallback",
      "Rehearse a synthetic interruption",
      "Record recovery time and missing prerequisites"
    ],
    "output": "Recovery exercise evidence and readiness decision",
    "duplicate": "Reconcile by Pilot version and exercise before retrying.",
    "tests": [
      "Unavailable owner",
      "failed recovery",
      "stale evidence"
    ],
    "acceptance": "An untested fallback remains an open readiness gap",
    "recovery": "Hold pilot activation until the recovery exercise passes"
  },
  {
    "id": "assess-staff-capacity-for-implementation",
    "sizingId": "32",
    "serviceId": "ai-readiness",
    "title": "Assess staff capacity for implementation",
    "industry": "Small businesses",
    "trigger": "Sponsor proposes a kickoff window",
    "inputs": "Staff availability, conflicting obligations and role requirements",
    "steps": [
      "Match roles to available hours",
      "Identify uncovered approvals",
      "Agree a feasible window or hold"
    ],
    "output": "Role-by-period capacity decision",
    "duplicate": "Reconcile by Project window and role before retrying.",
    "tests": [
      "Owner absent",
      "overlap",
      "unknown availability"
    ],
    "acceptance": "Concurrent commitments produce an explicit capacity conflict",
    "recovery": "Withdraw proposed window and reschedule against verified availability"
  },
  {
    "id": "reassess-capability-gaps-against-the-original-baseline",
    "sizingId": "29",
    "serviceId": "ai-readiness",
    "title": "Reassess capability gaps against the original baseline",
    "industry": "Growing businesses",
    "trigger": "An agreed reassessment date arrives",
    "inputs": "Baseline revision, remediation promises and new evidence",
    "steps": [
      "Compare unchanged rubric dimensions",
      "Verify each closure",
      "Retain original values and assign follow-up dates"
    ],
    "output": "Reassessment linked to original gaps",
    "duplicate": "Reconcile by Baseline revision and gap ID before retrying.",
    "tests": [
      "Rubric change",
      "absent evidence",
      "overdue review"
    ],
    "acceptance": "A changed scoring rubric cannot silently create improvement",
    "recovery": "Preserve the baseline and reopen disputed closures"
  },
  {
    "id": "resolve-contradictions-across-policy-sources",
    "sizingId": "45",
    "serviceId": "context-engineering",
    "title": "Resolve contradictions across policy sources",
    "industry": "Professional services",
    "trigger": "A policy change introduces conflicting terms",
    "inputs": "Policy revisions, effective dates and decision owner",
    "steps": [
      "Extract conflicting clauses",
      "Determine authority and scope",
      "Hold the disputed answer until resolved"
    ],
    "output": "Source conflict register and decision record",
    "duplicate": "Reconcile by Policy pair and clause before retrying.",
    "tests": [
      "Retroactive date",
      "scope mismatch",
      "unsigned revision"
    ],
    "acceptance": "A later upload cannot override an authoritative effective policy",
    "recovery": "Restore the prior authoritative clause and escalate the conflict"
  },
  {
    "id": "prepare-a-role-limited-project-briefing-packet",
    "sizingId": "27",
    "serviceId": "context-engineering",
    "title": "Prepare a role-limited project briefing packet",
    "industry": "Consultancies",
    "trigger": "A contributor joins an agreed workstream",
    "inputs": "Role scope, approved brief, references and exclusions",
    "steps": [
      "Choose role-authorized sections",
      "Attach current dependencies",
      "Verify exclusion of margin and private notes"
    ],
    "output": "Role-scoped contributor brief",
    "duplicate": "Reconcile by Workstream, role and brief revision before retrying.",
    "tests": [
      "External role",
      "revoked access",
      "obsolete brief"
    ],
    "acceptance": "Contractor sees approved tasks while private margin stays excluded",
    "recovery": "Withdraw the packet and rebuild for the verified role"
  },
  {
    "id": "evaluate-a-prompt-revision-on-fixed-cases",
    "sizingId": "25",
    "serviceId": "context-engineering",
    "title": "Evaluate a prompt revision on fixed cases",
    "industry": "Operations teams",
    "trigger": "Prompt owner proposes a change",
    "inputs": "Old and candidate prompts, redacted cases and acceptance rubric",
    "steps": [
      "Freeze evaluation cases",
      "Compare outputs on the same criteria",
      "Record regressions and release recommendation"
    ],
    "output": "Prompt comparison with failing examples",
    "duplicate": "Reconcile by Prompt revision and evaluation case before retrying.",
    "tests": [
      "Format gain",
      "grounding regression",
      "empty input"
    ],
    "acceptance": "Better formatting cannot offset a required factual failure",
    "recovery": "Reinstate prior prompt and preserve failing cases"
  },
  {
    "id": "triage-unmatched-invoice-exceptions",
    "sizingId": "48",
    "serviceId": "agentic-automation",
    "title": "Triage unmatched invoice exceptions",
    "industry": "Accounting support",
    "trigger": "Reviewer selects an unmatched batch",
    "inputs": "Invoice aliases, purchase orders and matching rules",
    "steps": [
      "Find exact references",
      "Group remaining differences by cause",
      "Present a review order with evidence"
    ],
    "output": "Invoice triage queue",
    "duplicate": "Reconcile by Account and invoice ID before retrying.",
    "tests": [
      "Equal amount wrong order",
      "duplicate",
      "missing reference"
    ],
    "acceptance": "Same-amount invoices with different order IDs remain unmatched",
    "recovery": "Return unresolved invoices to bookkeeping with references intact"
  },
  {
    "id": "review-unassigned-service-tickets-for-dispatch",
    "sizingId": "12",
    "serviceId": "agentic-automation",
    "title": "Review unassigned service tickets for dispatch",
    "industry": "Trades",
    "trigger": "Dispatch queue reaches review threshold",
    "inputs": "Ticket priority, required skills, service areas and availability",
    "steps": [
      "Filter ineligible crews",
      "List eligible assignments with conflicts",
      "Escalate urgent ambiguities to dispatcher"
    ],
    "output": "Dispatch review queue with eligible crews",
    "duplicate": "Reconcile by Ticket and roster revision before retrying.",
    "tests": [
      "Missing skill",
      "unavailable crew",
      "urgent ambiguity"
    ],
    "acceptance": "Unqualified crews cannot appear as eligible",
    "recovery": "Revert to manual assignment using current roster"
  },
  {
    "id": "review-downstream-impact-of-a-configuration-change",
    "sizingId": "47",
    "serviceId": "agentic-automation",
    "title": "Review downstream impact of a configuration change",
    "industry": "Managed operations",
    "trigger": "Configuration owner proposes a change",
    "inputs": "Change request, permitted dependency graph and owners",
    "steps": [
      "Trace declared consumers",
      "Group dependencies by owner",
      "Stage a test checklist for each affected consumer"
    ],
    "output": "Change impact register and test owners",
    "duplicate": "Reconcile by Change revision and dependent component before retrying.",
    "tests": [
      "Missing dependency",
      "cycle",
      "owner change"
    ],
    "acceptance": "Undocumented dependencies remain unknown and require review",
    "recovery": "Withdraw the recommendation and restore approved dependency map"
  },
  {
    "id": "diagnose-stalled-onboarding-prerequisites",
    "sizingId": "26",
    "serviceId": "agentic-automation",
    "title": "Diagnose stalled onboarding prerequisites",
    "industry": "Agencies",
    "trigger": "A case exceeds agreed waiting time",
    "inputs": "Accepted checklist, assignments and verified completion",
    "steps": [
      "Find first unfinished prerequisite",
      "Check evidence freshness",
      "Draft an internal recovery recommendation"
    ],
    "output": "Stalled case review with responsible party",
    "duplicate": "Reconcile by Case and prerequisite before retrying.",
    "tests": [
      "Missing evidence",
      "client-held grant",
      "changed sequence"
    ],
    "acceptance": "A client-held dependency is visible without attributing consultant delay",
    "recovery": "Restore ownership and the last confirmed prerequisite"
  },
  {
    "id": "retire-obsolete-sops-from-current-search",
    "sizingId": "45",
    "serviceId": "knowledge-management",
    "title": "Retire obsolete SOPs from current search",
    "industry": "Field services",
    "trigger": "Owner withdraws a procedure",
    "inputs": "Replacement version, search index and training references",
    "steps": [
      "Identify obsolete entries",
      "Remove their retrieval eligibility",
      "Verify replacement links and retain historical custody"
    ],
    "output": "Retirement record and current references",
    "duplicate": "Reconcile by Document ID and retired revision before retrying.",
    "tests": [
      "Old title",
      "withdrawn successor",
      "historic query"
    ],
    "acceptance": "Searching an old title returns its current successor or a documented gap",
    "recovery": "Preserve the retired record for authorized historical lookup"
  },
  {
    "id": "resolve-inconsistent-process-terminology",
    "sizingId": "27",
    "serviceId": "knowledge-management",
    "title": "Resolve inconsistent process terminology",
    "industry": "Professional services",
    "trigger": "Teams report conflicting meanings",
    "inputs": "Glossary, source owners, abbreviations and examples",
    "steps": [
      "Cluster aliases",
      "Review definitions with owners",
      "Publish versioned terms and examples"
    ],
    "output": "Qualified glossary with source ownership",
    "duplicate": "Reconcile by Canonical term and vocabulary version before retrying.",
    "tests": [
      "Department homonym",
      "rename",
      "obsolete acronym"
    ],
    "acceptance": "Different department meanings remain explicitly qualified",
    "recovery": "Reinstate prior approved glossary entry"
  },
  {
    "id": "reconcile-competing-operating-manual-copies",
    "sizingId": "45",
    "serviceId": "knowledge-management",
    "title": "Reconcile competing operating manual copies",
    "industry": "Trades",
    "trigger": "Multiple active manuals appear",
    "inputs": "Document digests, dates, owners and permissions",
    "steps": [
      "Group exact copies",
      "Compare divergent sections",
      "Propose authoritative text for owner decision"
    ],
    "output": "Canonical manual index and disputed sections",
    "duplicate": "Reconcile by Manual, section and digest before retrying.",
    "tests": [
      "Identical copy",
      "conflicting instruction",
      "unauthorized source"
    ],
    "acceptance": "Identical copies deduplicate while distinct instructions require review",
    "recovery": "Restore reviewed source priority and hold disputed sections"
  },
  {
    "id": "route-unsupported-questions-to-source-owners",
    "sizingId": "25",
    "serviceId": "knowledge-management",
    "title": "Route unsupported questions to source owners",
    "industry": "Support teams",
    "trigger": "Retrieval finds no supported answer",
    "inputs": "Question category, permitted sources and escalation roster",
    "steps": [
      "Classify missing topic",
      "Find its source owner",
      "Link resolution to the original question"
    ],
    "output": "Owned knowledge-gap queue",
    "duplicate": "Reconcile by Question case and missing topic before retrying.",
    "tests": [
      "No owner",
      "conflicting response",
      "reopened question"
    ],
    "acceptance": "Unanswered questions produce owned follow-up without invented answers",
    "recovery": "Reopen the unresolved question and retain prior approved answer"
  },
  {
    "id": "audit-knowledge-access-after-a-role-change",
    "sizingId": "45",
    "serviceId": "knowledge-management",
    "title": "Audit knowledge access after a role change",
    "industry": "Professional practices",
    "trigger": "A staff role changes",
    "inputs": "Approved access matrix, source groups and test roles",
    "steps": [
      "List formerly visible sources",
      "Query under changed role",
      "Record residual access for removal"
    ],
    "output": "Role-transition access findings",
    "duplicate": "Reconcile by Role transition and source group before retrying.",
    "tests": [
      "Revoked group",
      "cached answer",
      "restricted citation"
    ],
    "acceptance": "Removed sources are excluded from both results and cited snippets",
    "recovery": "Suspend affected retrieval scope and retest the changed role"
  },
  {
    "id": "process-revocation-of-a-workflow-authorization",
    "sizingId": "50",
    "serviceId": "ai-governance",
    "title": "Process revocation of a workflow authorization",
    "industry": "Managed operations",
    "trigger": "Client withdraws permission",
    "inputs": "Scope reference, active workflows and named owners",
    "steps": [
      "Identify dependent work",
      "Record effective hold",
      "Confirm external disablement separately by system owner"
    ],
    "output": "Revocation register with verified outcomes",
    "duplicate": "Reconcile by Authorization revision and workflow ID before retrying.",
    "tests": [
      "Expired grant",
      "unconfirmed provider",
      "attempted reactivation"
    ],
    "acceptance": "External disablement stays unverified pending owner evidence",
    "recovery": "Keep affected work on hold until new written authorization"
  },
  {
    "id": "review-retention-and-disposal-evidence",
    "sizingId": "23",
    "serviceId": "ai-governance",
    "title": "Review retention and disposal evidence",
    "industry": "Professional practices",
    "trigger": "Retention deadline or contract end arrives",
    "inputs": "Data inventory, retention terms, holds and custodians",
    "steps": [
      "Distinguish copies by owner",
      "Identify eligible actions",
      "Record reviewed evidence and unresolved holds"
    ],
    "output": "Custodian disposition record",
    "duplicate": "Reconcile by Data category, system and retention event before retrying.",
    "tests": [
      "Active hold",
      "shared copy",
      "missing custodian"
    ],
    "acceptance": "A hold prevents a disposal recommendation on affected records",
    "recovery": "Suspend disposal and preserve retention evidence"
  },
  {
    "id": "assess-a-proposed-ai-vendor-against-controls",
    "sizingId": "46",
    "serviceId": "ai-governance",
    "title": "Assess a proposed AI vendor against controls",
    "industry": "Small businesses",
    "trigger": "Client nominates a vendor",
    "inputs": "Use case, allowed data, terms and required controls",
    "steps": [
      "Map requirements to evidence",
      "Identify gaps in retention or access",
      "Present decision and reassessment date"
    ],
    "output": "Vendor control matrix and reviewed disposition",
    "duplicate": "Reconcile by Vendor, use case and assessment revision before retrying.",
    "tests": [
      "Unverified claim",
      "changed terms",
      "unsupported data"
    ],
    "acceptance": "Unsubstantiated claims remain unverified",
    "recovery": "Keep the vendor outside the permitted use case until evidence is reviewed"
  },
  {
    "id": "teach-recognition-of-unsupported-ai-answers",
    "sizingId": "27",
    "serviceId": "ai-training",
    "title": "Teach recognition of unsupported AI answers",
    "industry": "Client service teams",
    "trigger": "Grounding evaluations reveal repeated errors",
    "inputs": "Redacted answers, source excerpts and escalation rubric",
    "steps": [
      "Compare outputs to sources",
      "Ask learners to locate unsupported claims",
      "Score independent corrections"
    ],
    "output": "Scored exercise with targeted follow-up",
    "duplicate": "Reconcile by Learner alias, skill and exercise before retrying.",
    "tests": [
      "Wrong citation",
      "plausible unsupported answer",
      "missed escalation"
    ],
    "acceptance": "A plausible answer lacking evidence triggers escalation",
    "recovery": "Repeat the exercise with approved sources and supervisor feedback"
  },
  {
    "id": "practice-interpreting-incomplete-roi-evidence",
    "sizingId": "48",
    "serviceId": "ai-training",
    "title": "Practice interpreting incomplete ROI evidence",
    "industry": "Business owners",
    "trigger": "Monthly report training begins",
    "inputs": "Synthetic baseline, cost ledger and partial attribution",
    "steps": [
      "Calculate example on a stated basis",
      "Separate capacity from cash",
      "Have learner explain coverage gaps"
    ],
    "output": "Reviewed ROI interpretation exercise",
    "duplicate": "Reconcile by Session and finance scenario before retrying.",
    "tests": [
      "Unknown cost",
      "negative return",
      "capacity only"
    ],
    "acceptance": "Learner cannot classify projected time as realized cash",
    "recovery": "Correct the example and reassess the affected competency"
  },
  {
    "id": "measure-adoption-following-a-training-cohort",
    "sizingId": "29",
    "serviceId": "ai-training",
    "title": "Measure adoption following a training cohort",
    "industry": "Small teams",
    "trigger": "Follow-up period closes",
    "inputs": "Eligible roster, opt-in usage and role expectations",
    "steps": [
      "Define eligible users",
      "Separate attendance from independent use",
      "Identify barriers to follow-up coaching"
    ],
    "output": "Cohort adoption review and limitations",
    "duplicate": "Reconcile by Cohort, role and period before retrying.",
    "tests": [
      "Attendance only",
      "role change",
      "opt-out"
    ],
    "acceptance": "Attendance without evidence of use stays outside the adoption numerator",
    "recovery": "Recompute using the reviewed roster and separate qualitative feedback"
  },
  {
    "id": "validate-after-hours-inbound-routing",
    "sizingId": "06",
    "serviceId": "voice-ai",
    "title": "Validate after-hours inbound routing",
    "industry": "Trades",
    "trigger": "Authorized pilot enters after-hours testing",
    "inputs": "Synthetic calls, timezone, holidays and answering roster",
    "steps": [
      "Exercise normal closure",
      "Test holiday overrides",
      "Verify fallback when staff are unreachable"
    ],
    "output": "After-hours routing and fallback test record",
    "duplicate": "Reconcile by Test call and schedule revision before retrying.",
    "tests": [
      "Holiday closure",
      "unavailable roster",
      "DST change"
    ],
    "acceptance": "Holiday override takes precedence without initiating outbound calls",
    "recovery": "Restore prior inbound schedule and verify human answering"
  },
  {
    "id": "test-ambiguous-inbound-intent-handling",
    "sizingId": "06",
    "serviceId": "voice-ai",
    "title": "Test ambiguous inbound intent handling",
    "industry": "Professional practices",
    "trigger": "Owner approves synthetic ambiguity exercise",
    "inputs": "Approved intents, exclusions and escalation roster",
    "steps": [
      "Present overlapping intents",
      "Verify uncertain classification escalates",
      "Review disposition with pilot operator"
    ],
    "output": "Intent routing and escalation evidence",
    "duplicate": "Reconcile by Inbound scenario and matrix revision before retrying.",
    "tests": [
      "Overlapping intent",
      "urgent exclusion",
      "unavailable transfer"
    ],
    "acceptance": "Unknown intents reach the approved fallback",
    "recovery": "Restore human handling and revise the intent rubric"
  },
  {
    "id": "verify-recording-preferences-in-an-inbound-pilot",
    "sizingId": "06",
    "serviceId": "voice-ai",
    "title": "Verify recording preferences in an inbound pilot",
    "industry": "Local services",
    "trigger": "Recording configuration change is proposed",
    "inputs": "Approved script, settings and synthetic caller choices",
    "steps": [
      "Test consent and refusal paths",
      "Inspect permitted evidence",
      "Document reviewed configuration decision"
    ],
    "output": "Pilot consent configuration test record",
    "duplicate": "Reconcile by Pilot revision and consent scenario before retrying.",
    "tests": [
      "Refusal",
      "script change",
      "fallback unavailable"
    ],
    "acceptance": "Refusal preserves the approved non-recorded route",
    "recovery": "Disable pilot recording and recheck human fallback"
  },
  {
    "id": "reconcile-incident-recovery-against-covered-hours",
    "sizingId": "49",
    "serviceId": "performance-monitoring",
    "title": "Reconcile incident recovery against covered hours",
    "industry": "Managed operations",
    "trigger": "An incident review closes",
    "inputs": "Executed coverage calendar, incident events, pauses and severity",
    "steps": [
      "Rebuild timeline",
      "Calculate covered elapsed time",
      "Compare recovery with agreed targets"
    ],
    "output": "Coverage-adjusted incident review",
    "duplicate": "Reconcile by Incident and executed SLA revision before retrying.",
    "tests": [
      "Approved pause",
      "missing restoration",
      "overnight holiday"
    ],
    "acceptance": "Holiday-crossing pause excludes only covered minutes",
    "recovery": "Reopen review and append a corrected timing version"
  },
  {
    "id": "review-model-usage-costs-against-budget",
    "sizingId": "48",
    "serviceId": "performance-monitoring",
    "title": "Review model usage costs against budget",
    "industry": "Small businesses",
    "trigger": "Cost review period ends",
    "inputs": "Meter export, units, rate revision and authorized budget",
    "steps": [
      "Reconcile calls to workstreams",
      "Calculate charges by rate period",
      "Flag unmatched spend and likely overage"
    ],
    "output": "Cost reconciliation and review exceptions",
    "duplicate": "Reconcile by Provider account, meter and billing period before retrying.",
    "tests": [
      "Rate change",
      "duplicate meter",
      "unmatched workstream"
    ],
    "acceptance": "A mid-period rate change uses both rates with unallocated spend visible",
    "recovery": "Withdraw allocation and recalculate from reviewed rates"
  },
  {
    "id": "back-test-alert-thresholds-against-known-incidents",
    "sizingId": "49",
    "serviceId": "performance-monitoring",
    "title": "Back-test alert thresholds against known incidents",
    "industry": "Managed operations",
    "trigger": "Monitoring owner reviews noisy alerts",
    "inputs": "Alert history, incidents, suppressions and expected runs",
    "steps": [
      "Group duplicate signals",
      "Identify false positives",
      "Test the proposed threshold against known critical cases"
    ],
    "output": "Threshold comparison with misses and false alerts",
    "duplicate": "Reconcile by Alert rule version and evaluation window before retrying.",
    "tests": [
      "Known critical case",
      "repeat signal",
      "incomplete sample"
    ],
    "acceptance": "A threshold missing known critical incidents fails review",
    "recovery": "Restore prior threshold and review the missed case"
  },
  {
    "id": "prioritize-investments-within-an-operating-budget",
    "sizingId": "29",
    "serviceId": "fractional-ai-leadership",
    "title": "Prioritize investments within an operating budget",
    "industry": "Small businesses",
    "trigger": "Leadership approves a planning envelope",
    "inputs": "Reviewed opportunities, cost estimates and risk controls",
    "steps": [
      "Compare proposals over the same period",
      "Reserve committed costs",
      "Present constrained choices for decision"
    ],
    "output": "Investment portfolio with budget and holds",
    "duplicate": "Reconcile by Planning cycle and opportunity revision before retrying.",
    "tests": [
      "Blocked control",
      "fixed commitment",
      "unknown cost"
    ],
    "acceptance": "A high-scoring proposal with a blocked control remains ineligible",
    "recovery": "Retain approved portfolio and reopen disputed assumptions"
  },
  {
    "id": "reconcile-vendor-renewals-to-objectives",
    "sizingId": "48",
    "serviceId": "fractional-ai-leadership",
    "title": "Reconcile vendor renewals to objectives",
    "industry": "Growing businesses",
    "trigger": "Renewal notice approaches",
    "inputs": "Vendor terms, owner, actual usage and business objective",
    "steps": [
      "Verify notice and renewal dates",
      "Compare usage to intended value",
      "Present renew, reduce and exit options"
    ],
    "output": "Renewal decision brief and evidence",
    "duplicate": "Reconcile by Vendor agreement and renewal occurrence before retrying.",
    "tests": [
      "Unknown notice period",
      "missing usage",
      "overlapping licenses"
    ],
    "acceptance": "Uncertain notice windows escalate and no renewal is executed",
    "recovery": "Keep contract status and request manual notice review"
  },
  {
    "id": "review-advisory-hours-against-allocations",
    "sizingId": "29",
    "serviceId": "fractional-ai-leadership",
    "title": "Review advisory hours against allocations",
    "industry": "Professional services",
    "trigger": "Advisory reporting period closes",
    "inputs": "Accepted allocation, time records, pending work and authorizations",
    "steps": [
      "Classify included and additional time",
      "Reconcile by objective",
      "Identify proposed changes needing written approval"
    ],
    "output": "Hours reconciliation by authorization state",
    "duplicate": "Reconcile by Agreement, period and time record before retrying.",
    "tests": [
      "Unapproved overage",
      "duplicate time",
      "disputed purpose"
    ],
    "acceptance": "Unapproved additional hours cannot become billable",
    "recovery": "Withdraw disputed classifications and return for owner review"
  },
  {
    "id": "maintain-an-executive-decision-outcome-log",
    "sizingId": "20",
    "serviceId": "fractional-ai-leadership",
    "title": "Maintain an executive decision outcome log",
    "industry": "Leadership teams",
    "trigger": "Steering meeting records a strategic decision",
    "inputs": "Decision text, alternatives, named owner and evidence",
    "steps": [
      "Capture approved choice",
      "Link its outcome indicator",
      "Schedule follow-up with original rationale retained"
    ],
    "output": "Versioned decision log and outcome review schedule",
    "duplicate": "Reconcile by Decision ID and review revision before retrying.",
    "tests": [
      "Decision reversed",
      "owner changed",
      "outcome missing"
    ],
    "acceptance": "Reversals append a new decision while preserving original rationale",
    "recovery": "Append a corrected reference and retain the original entry"
  },
  {
    "id": "prepare-an-advisory-offboarding-handover",
    "sizingId": "26",
    "serviceId": "fractional-ai-leadership",
    "title": "Prepare an advisory offboarding handover",
    "industry": "Small businesses",
    "trigger": "Accepted agreement approaches termination",
    "inputs": "Active obligations, roadmap, owners and access inventory",
    "steps": [
      "Assign continuing obligations",
      "Identify access for revocation",
      "Review remaining decisions and custody with client"
    ],
    "output": "Handover register with outstanding responsibilities",
    "duplicate": "Reconcile by Agreement and handover item before retrying.",
    "tests": [
      "Missing recipient",
      "unowned obligation",
      "unverified revocation"
    ],
    "acceptance": "Unassigned work stays open with explicit escalation",
    "recovery": "Reopen unverified tasks and retain the last agreed owner"
  },
  {
    "id": "compare-answer-engine-citations-for-a-local-service",
    "sizingId": "18",
    "serviceId": "digital-transformation",
    "title": "Compare answer-engine citations for a local service",
    "industry": "Local practices",
    "trigger": "Client requests repeat visibility sampling",
    "inputs": "Approved query, platform, model, location and previous evidence",
    "steps": [
      "Repeat equivalent query context",
      "Record dates and cited pages",
      "Compare like observations and disclose limitations"
    ],
    "output": "Versioned citation comparison with evidence",
    "duplicate": "Reconcile by Query version, platform and observed time before retrying.",
    "tests": [
      "Model change",
      "no citation",
      "location change"
    ],
    "acceptance": "Model changes create a new comparison group and absent citations remain valid observations",
    "recovery": "Withdraw noncomparable comparisons and restart from matching query version"
  },
  {
    "id": "map-visitor-intent-to-office-and-callback-route",
    "sizingId": "12",
    "serviceId": "digital-transformation",
    "title": "Map visitor intent to office and callback route",
    "industry": "Multi-location practices",
    "trigger": "Owner approves location navigation changes",
    "inputs": "Public specialties, offices, territories and callback rules",
    "steps": [
      "Map visitor questions to offices",
      "Test mobile selection",
      "Verify callback routing with synthetic inquiries"
    ],
    "output": "Intent-to-office map and callback test record",
    "duplicate": "Reconcile by Office ID and intent route before retrying.",
    "tests": [
      "Outside territory",
      "unknown specialty",
      "closed office"
    ],
    "acceptance": "Out-of-area inquiries receive the approved alternative without entering the wrong queue",
    "recovery": "Restore prior routing and offer manual callback review"
  },
  {
    "id": "preserve-search-entry-points-during-a-site-migration",
    "sizingId": "18",
    "serviceId": "digital-transformation",
    "title": "Preserve search entry points during a site migration",
    "industry": "Local businesses",
    "trigger": "Replacement site reaches release QA",
    "inputs": "Legacy URLs, target routes, canonical policy and redirects",
    "steps": [
      "Inventory current entry pages",
      "Map relevant destinations",
      "Check redirect chains and intentional 404s"
    ],
    "output": "Redirect map and unresolved retired routes",
    "duplicate": "Reconcile by Legacy canonical URL and release revision before retrying.",
    "tests": [
      "Retired service",
      "redirect loop",
      "canonical conflict"
    ],
    "acceptance": "Valid entries resolve in one hop and retired services avoid misleading homepage redirects",
    "recovery": "Restore previous redirect rules and retest affected URLs"
  }
];
