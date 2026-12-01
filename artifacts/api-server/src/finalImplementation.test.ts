import { createOwnerMetricsRouter } from "./routes/ownerMetrics";
import {reconcileFees} from "./lib/feeReconciliation";
import {reviewObservation} from "./lib/observationReview";
import {ValueReportInput} from "./lib/engagementWorkspace";
import { createProspectingRouter } from "./routes/prospecting";
import { conflictingAeoSets, conflictingAeoVersions } from "./lib/seoEvidence";
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import express, { type RequestHandler } from "express";
import request from "supertest";
import Stripe from "stripe";
import { createDeliveryMilestonesRouter } from "./routes/deliveryMilestones";
import { quoteLiveWebhook } from "./routes/quotePayments";
import { emptyBusinessContext } from "./lib/businessContext";
import { opportunity, readiness } from "./lib/consultingIntelligence";
import { forecast, ForecastInput, kpiRegistry, MeasurementPlan, OpportunityReview } from "./lib/engagementMeasurement";
import { FinancialEntry, sharesFinancialSource, sumFinancialLedger } from "./lib/financialBenefitLedger";
import { managedPlaybook, managedPlaybookOptions } from "./lib/managedPlaybook";
import { buildOperatingPlan, operatingGovernanceReasons, publishedOperatingPlan } from "./lib/operatingPlan";
import { SlaIncident, slaTiming } from "./lib/slaClock";
import { classifyThreads } from "./lib/prospectGmail";
import { publishedBusinessMailboxes } from "./lib/prospectSiteReview";
import { workflowSpecifications } from "./lib/workflowSpecifications";
import { assessProspect } from "./lib/prospecting";
import { contractBindingFor, newContractBinding } from "./lib/engagementContract";

import { transformationServices } from "./lib/transformationServices";
import { createEngagementWorkspaceRouter } from "./routes/engagementWorkspace";
import { createAdminRouter } from "./routes/admin";
import { createOperationsRouter } from "./routes/operations";
import { createPortalRouter } from "./routes/portal";
import { reviewedInvestment } from "./lib/customQuote";
import type { AuthedRequest } from "./lib/auth";
import { prisma } from "./lib/db";
import { isSuppressed, suppressProspect, suppressionKeys } from "./lib/prospectSuppression";

const evidence = {score: 4, evidence: "confidential reference 24"};
const scores = {infrastructure: evidence, data: evidence, process: evidence, adoption: evidence, governance: evidence, team: evidence};
const opportunityScores = {serviceId: "workflow-engineering", impact: evidence, roi: evidence, feasibility: evidence, urgency: evidence, confidence: evidence};
const cleared = (clientId: string) => ({...emptyBusinessContext(clientId), decisionOwner: "Operator",
  accessReview: "confirmed", dataReview: "confirmed", humanOversight: "confirmed", regulatedReview: "not-applicable"});

test("readiness preserves unknown dimensions and opportunity governance overrides the weighted score", () => {
  assert.equal(readiness(scores).score, 100);
  assert.deepEqual(readiness({...scores, data: {score: null, evidence: ""}}), {score: null, coverage: 5, total: 6, missing: ["data"]});
  assert.equal(opportunity({...opportunityScores, impact: {score: 0, evidence: "Reviewed"}}, cleared("scope"), "scope").score, 70);
  assert.equal(opportunity(opportunityScores, {...cleared("scope"), accessReview: "blocked"}, "scope").priority, "blocked");
  assert.equal(opportunity({...opportunityScores, serviceId: "voice-ai"}, cleared("scope"), "scope").priority, "discovery");
  assert.ok(transformationServices.every(service => kpiRegistry.some(kpi => kpi.serviceId === service.id)));
});

test("catalog procedures have complete controls, unique instructions and valid opportunity selections", () => {
  assert.equal(workflowSpecifications.length, 100);
  assert.equal(new Set(workflowSpecifications.map(spec => spec.sizingId)).size, 50);
  assert.equal(new Set(workflowSpecifications.map(spec => spec.steps.join("|"))).size, 100);
  for (const spec of workflowSpecifications) {
    assert.ok(Object.values(spec).every(value => typeof value !== "string" || value.trim()), spec.id);
    assert.ok(spec.steps.length >= 3 && spec.tests.length >= 3, spec.id);
    assert.ok(kpiRegistry.some(kpi => kpi.id === spec.kpi && kpi.serviceId === spec.serviceId), spec.id);
  }
  const input = {reference: "SERVICE-1", title: "Route estimates", scores: opportunityScores, validatedFacts: "", assumptions: "",
    missingInformation: "", recommendation: "Verify dispatch ownership", adjustmentReason: ""};
  const specification = {id: "route-service-estimates", version: 1};
  assert.deepEqual(OpportunityReview.parse({...input, specification}).specification, specification);
  assert.ok(!OpportunityReview.safeParse({...input, specification: {...specification, version: 2}}).success);
  assert.ok(!OpportunityReview.safeParse({...input, specification: {...specification, id: "assess-digital-controls"}}).success);
});

const scenario = {reductionPercent: 50, adoptionPercent: 100, effectivenessPercent: 100, realizablePercent: 50,
  incrementalMonthlyRevenueCents: 10000, contributionMarginPercent: 50, attributionPercent: 50, rampMonths: 0};
const assumption = ForecastInput.parse({monthlyWorkload: 60, minutesPerUnit: 60, hourlyCostCents: 1000,
  implementationFeeCents: 10000, recurringFeeCents: 10000, monthlyExpenseCents: 0, months: 4,
  conservative: {...scenario, reductionPercent: 0}, expected: scenario, optimistic: {...scenario, rampMonths: 2}});

test("three-scenario ROI keeps capacity and attributable profit separate and handles unknown and zero denominators", () => {
  const result = forecast(assumption);
  assert.equal(result.expected.capacityHours, 30);
  assert.equal(result.expected.capacityValueCents, 30000);
  assert.equal(result.expected.monthlyBenefitCents, 17500);
  assert.equal(result.expected.cumulativeNetCents, 20000);
  assert.equal(result.expected.paybackMonth, 2);
  assert.equal(result.expected.roiPercent, 40);
  assert.equal(result.conservative.roiPercent, -80);
  assert.equal(result.conservative.paybackMonth, null);
  assert.equal(result.optimistic.paybackMonth, 3);
  assert.equal(forecast({...assumption, monthlyWorkload: null}).expected.roiPercent, null);
  assert.equal(forecast({...assumption, implementationFeeCents: 0, recurringFeeCents: 0}).expected.roiPercent, null);
});

const financial = FinancialEntry.parse({
  reference: "BEN-001", title: "Reviewed cash savings", workstream: "Intake", financialPeriod: "2026-10",
  category: "expense-reduction", grossCents: 10000, incrementalCents: 0, incrementalCostRecord: "", attributableCents: 8000,
  attributionMethod: "Compare invoices tied to the verified retired service", attributionConfidence: "high",
  comparability: "Identical tier and coverage", sourceSystem: "Ledger", sourceRecord: "invoice-101",
  evidenceClass: "Document verified", capturedOn: "2026-11-02", evidenceMethod: "Reviewed finalized invoice",
  permissions: "Aggregate amount confirmed by client", limitations: "No other months inferred", adjustmentReason: "",
});

test("financial ledger excludes observed-only revenue and includes verified reversals on one cash basis", () => {
  const paid = FinancialEntry.parse({...financial, reference: "PAY-001", grossCents: 10000, attributableCents: 10000, category: "engagement-payment"});
  const reversal = FinancialEntry.parse({...financial, reference: "REV-001", financialPeriod: "2026-11", grossCents: -3000, attributableCents: -3000});
  const onlyObserved = FinancialEntry.parse({...financial, reference: "REV-002", category: "incremental-revenue", grossCents: 15000,
    attributableCents: 0, attributionConfidence: "low"});
  const out = sumFinancialLedger([financial, paid, reversal, onlyObserved]);
  assert.equal(out.observedRevenueCents, 15000);
  assert.equal(out.verifiedBenefitCents, 5000);
  assert.equal(out.roiPercent, -50);
  assert.equal(sumFinancialLedger([paid, onlyObserved]).roiPercent, null);
  assert.equal(FinancialEntry.safeParse({...onlyObserved, attributableCents: 1}).success, false);
  assert.equal(FinancialEntry.safeParse({...financial, incrementalCents: 1}).success, false);
});

const incident = SlaIncident.parse({
  title: "Example incident", reference: "INC-001", slaVersion: 3, severity: "P2", reportedAt: "2026-03-06T16:45:00-07:00",
  acknowledgedAt: "2026-03-09T10:05:00-06:00", respondedAt: "2026-03-09T10:15:00-06:00",
  restoredAt: "2026-03-10T09:30:00-06:00", resolvedAt: "2026-03-10T10:00:00-06:00",
  pauses: [{from: "2026-03-10T09:10:00-06:00", to: "2026-03-10T09:20:00-06:00", reason: "Client approved dependency", authorizationReference: "ref-44"}],
  escalations: "", exceptions: "", evidence: "ticket 2",
});
const targets = {responseMinutes: 30, restorationMinutes: 40};
test("SLA clock excludes holidays, off-hours and authorized pauses across DST", () => {
  const timing = slaTiming(incident, {intervals: (["Mon", "Tue", "Fri"] as const).map(day => ({day, startMinute: 540, endMinute: 1020})),
    excludedDates: ["2026-03-09"], targets: {P1: targets, P2: targets, P3: targets, P4: targets}}, "America/Denver");
  assert.equal(timing?.acknowledgment, 15);
  assert.equal(timing?.response, 15);
  assert.equal(timing?.restoration, 35);
  assert.equal(timing?.resolution, 65);
  assert.equal(timing?.metRestoration, true);
  assert.equal(slaTiming(incident, undefined, "America/Denver"), null);
  assert.equal(SlaIncident.safeParse({...incident, pauses: [...incident.pauses, ...incident.pauses]}).success, false);
});

test("open SLA deadlines count covered time beyond ninety days", () => {
  const open = SlaIncident.parse({...incident, reportedAt: "2026-01-01T00:00:00Z", acknowledgedAt: null,
    respondedAt: null, restoredAt: null, resolvedAt: null, pauses: []});
  const calendar = {intervals: [{day: "Thu" as const, startMinute: 0, endMinute: 60}],
    excludedDates: [], targets: {P1: targets, P2: targets, P3: targets, P4: targets}};
  const timing = slaTiming(open, calendar, "UTC", "2026-05-01T00:00:00Z");
  assert.equal(timing?.elapsedCoveredMinutes, 1080);
  assert.equal(timing?.responseStatus, "breached");
  assert.equal(timing?.responseDeadline, "2026-01-01T00:30:00.000Z");
  assert.equal(slaTiming(open, calendar, "UTC", "2026-01-01T00:10:00Z")?.responseStatus, "open");
});

test("authorized SLA severity changes retain completed milestones and can restart outstanding clocks", () => {
  const changeAt = "2025-11-04T10:30:00Z";
  const revised = SlaIncident.parse({...incident, reportedAt: "2025-11-04T08:00:00Z",
    acknowledgedAt: "2025-11-04T08:10:00Z", respondedAt: "2025-11-04T08:20:00Z",
    restoredAt: "2025-11-04T11:00:00Z", resolvedAt: "2025-11-04T11:10:00Z", pauses: [],
    severity: "P3", severityChanges: [{at: changeAt, severity: "P1", clock: "restart",
      authorizationReference: "written approval", reason: "Scope escalation switched the pending restoration target"}],
  });
  const calendar = {intervals: [{day: "Tue" as const, startMinute: 480, endMinute: 720}],
    excludedDates: [], targets: {P1: {responseMinutes: 5, restorationMinutes: 45}, P2: targets, P3: targets, P4: targets}};
  const result = slaTiming(revised, calendar, "UTC", "2025-11-04T12:00:00Z");
  assert.equal(result?.response, 20);
  assert.equal(result?.responseMinutes, targets.responseMinutes);
  assert.equal(result?.restoration, 30);
  assert.equal(result?.restorationStatus, "met");
  const continuing = slaTiming({...revised, severityChanges: [{...revised.severityChanges![0]!, clock: "keep-elapsed"}]},
    calendar, "UTC", "2025-11-04T12:00:00Z");
  assert.equal(continuing?.restoration, 180);
  assert.equal(continuing?.restorationStatus, "breached");
  assert.equal(SlaIncident.safeParse({...revised, severityChanges: [{...revised.severityChanges![0]!, at: "2025-11-04T11:20:00Z"}]}).success, false);
});

test("fee reconciliation separates invoice balances and documented cash and removes matched provider receipts",()=>{
  const receipt={id:"paid",liveMode:true,sessionId:"checkout",invoiceId:"invoice",amountCents:12000,refundedCents:2000,paidAt:new Date()};
  const entry={...financial,category:"engagement-payment" as const,grossCents:12000,paymentLink:"paid"};
  const result=reconcileFees(25000,[entry,{...entry,paymentLink:undefined,grossCents:2500}],[
    receipt,{...receipt,id:"open",invoiceId:"second",amountCents:5000,paidAt:null},{...receipt,id:"test",liveMode:false}]);
  assert.equal(result.collectedCents,12500);
  assert.equal(result.matchedRecords,1);
  assert.equal(result.documentedInvoiceBalanceCents,5000);
  assert.equal(result.contractedLessCollectedCents,12500);
  assert.equal(reconcileFees(0,[],[]).collectedCents,null);
});

test("manual invoices and partial receipts stay separate, unallocated refunds stay visible", () => {
  const invoice = {...financial, reference: "INV-1", category: "engagement-invoice" as const, financialPeriod: "2025-10",
    grossCents: 100000, attributableCents: 100000};
  const payment = {...invoice, reference: "PAY-1", category: "engagement-payment" as const, grossCents: 25000,
    attributableCents: 25000, paymentInvoice: invoice.reference, financialPeriod: "2025-11"};
  const credit = {...payment, reference: "CREDIT-1", grossCents: -5000, attributableCents: -5000};
  const provider = {id: "legacy", sessionId: "cs-legacy", invoiceId: "in-legacy", amountCents: 10000, refundedCents: 2000,
    paidAt: new Date("2025-10-18T13:01:00Z"), liveMode: true};
  const before = reconcileFees(125000, [invoice, payment, credit], [provider], "2025-10");
  assert.equal(before.manualInvoiceBalanceCents, 100000);
  assert.equal(before.collectedCents, 10000);
  assert.equal(before.undatedRefundCents, 2000);
  const current = reconcileFees(125000, [invoice, payment, credit], [provider]);
  assert.equal(current.manualInvoiceCents, 100000);
  assert.equal(current.manualInvoiceBalanceCents, 80000);
  assert.equal(current.collectedCents, 28000);
  assert.equal(sumFinancialLedger([invoice, payment, credit], current.cashPeriods, current.undatedRefundCents).investmentCents, 28000);
  assert.equal(reconcileFees(null, [{...payment, sourceSystem: "Stripe", sourceRecord: "CS-LEGACY"}], [provider]).conflictingManualRecords, 1);
  assert.equal(sumFinancialLedger([invoice]).investmentCents, null);
});

test("financial source namespaces distinguish independent ledgers and reserve legacy IDs conservatively", () => {
  const named = {...financial, sourceAccount: "billing-main"};
  assert.equal(sharesFinancialSource(named, {...named, sourceRecord: " Invoice-101 "}), true);
  assert.equal(sharesFinancialSource(named, {...named, sourceAccount: "billing-other"}), false);
  assert.equal(sharesFinancialSource(named, {...financial, sourceSystem: "legacy"}), true);
});

test("tracked answer-engine observations require a new version for a changed query scope", () => {
  const original = {queryReference: "SERVICE-01", queryVersion: 1, question: "Who offers repair?",
    platform: "Fixture", model: "A", locationContext: "Denver", sampledOn: "2026-11-01",
    observedMention: false, citations: [], limitations: "One manual observation"};
  assert.equal(conflictingAeoVersions([original, {...original, sampledOn: "2026-11-12", observedMention: true}]), false);
  assert.equal(conflictingAeoVersions([original, {...original, model: "B"}]), true);
  assert.equal(conflictingAeoVersions([original, {...original, model: "B", queryVersion: 2}]), false);
  const first = {querySet: {reference: "BOARD", version: 1}, aeo: [original]};
  const second = {...first, aeo: [{...original, queryReference: "NEW"}]};
  assert.equal(conflictingAeoSets([first, second]), true);
  assert.equal(conflictingAeoSets([first, {...second, querySet: {reference: "BOARD", version: 2}}]), false);
});

test("legacy workflow classification, stale authorization, and private publication fields", () => {
  const plan = buildOperatingPlan(null);
  const prior = {...plan, workflows: [{...plan.workflows[0]!, id: "voice-ai", serviceId: "voice-ai", realm: "business" as const}]};
  const input = {prior, trustedIntake: plan, clientId: "first", today: "2026-11-26",
    context: {version: 2, profile: cleared("first")}};
  assert.match(operatingGovernanceReasons({...input, current: {...prior, workflows: [{...prior.workflows[0]!, serviceId: undefined}]}})[0]!, /original service/);
  assert.match(operatingGovernanceReasons({...input, current: {...prior, workflows: [{...prior.workflows[0]!, status: "live"}]}})[0]!, /pilot evidence/);
  const current = {...plan, workflows: [{...plan.workflows[0]!, id: "website-delivery", realm: "business" as const,
    status: "configured" as const, authorization: {contextVersion: 1, approvedOn: "2026-11-25", reference: "private", scope: "Authorized scope"}}]};
  const check = {...input, prior: current, current};
  assert.match(operatingGovernanceReasons(check)[0]!, /current Business Context/);
  assert.deepEqual(operatingGovernanceReasons({...check, context: {version: 1, profile: cleared("first")}}), []);
  assert.equal(publishedOperatingPlan(current).workflows[0]!.authorization, undefined);
  const pilot = {...prior, workflows: [{...prior.workflows[0]!, status: "configured" as const,
    authorization: {contextVersion: 2, approvedOn: "2026-11-25", scope: "Inbound routing pilot", reference: "Reviewed approval"},
    inboundPilot: {scope: "inbound-only" as const, approvedOn: "2026-11-25", fallbackOwner: "Operator",
      disclosure: "Reviewed caller disclosure", testEvidence: "Synthetic routing results"},
    playbook: {mode: "guided" as const, specification: {id: "observe-inbound-routing-pilot", version: 1 as const},
      reviews: [{stage: "kickoff" as const, reviewedOn: "2026-11-25", evidence: "Reviewed"},
        {stage: "access" as const, reviewedOn: "2026-11-25", evidence: "Reviewed"}]}}]};
  assert.deepEqual(operatingGovernanceReasons({...input, current: pilot}), []);
});

test("Gmail reconciliation for a Sent transition excludes drafts and the qualification rubric uses approved weights", () => {
  const made = (labelIds: string[]) => [{messages: [{labelIds, internalDate: Date.now(), payload: {headers: [
    {name: "From", value: "shea@atgconsulting.io"}, {name: "To", value: "office@example.org"},
  ]}}]}];
  assert.equal(classifyThreads(made(["DRAFT"]), "office@example.org", "shea@atgconsulting.io", true).lastOutboundAt, null);
  assert.equal(classifyThreads(made(["SENT"]), "office@example.org", "shea@atgconsulting.io", true).status, "outbound_found");
  const review = {industryFit: 0, sizeFit: 0, urgency: 0, contactConfidence: 5, observableNeed: 5, suppressed: false,
    qualification: {economicPotential: 5, serviceFit: 0, feasibility: 0, expansion: 0},
    evidence: [{claim: "Observed", sourceUrl: "https://example.org", observedAt: "2026-11-26", verified: true}]};
  assert.equal(assessProspect(review).total, 65);
  assert.equal(assessProspect(review).priority, "qualified");
  assert.equal(assessProspect({...review, suppressed: true}).label, "HOLD");
});

test("official-page mail candidates exclude personal addresses and the catalog links each service to a KPI", () => {
  assert.deepEqual(publishedBusinessMailboxes(
    '<a href="mailto:Info@business.org?subject=Quote">Request details</a>' +
    '<a href="mailto:named.person@business.org">Contact an individual</a>' +
    '<a href="mailto:info@business.org">Duplicate</a>'
  ), ["info@business.org"]);
  assert.equal(new Set(workflowSpecifications.map(spec => spec.id)).size, 100);
  assert.ok(transformationServices.every(service => workflowSpecifications.some(spec => spec.serviceId === service.id && spec.tests.length >= 3)));
});

const plan = MeasurementPlan.parse({
  title: "Original measurement plan", objectives: "Decrease handling time", cadence: "Monthly", evaluationOn: "2026-12-01",
  registryVersion: 1, calculationVersion: 1, forecast: assumption,
  metrics: [{kpiId: "processing-time", workstream: "Requests", owner: "Client", source: "Operator sample",
    evidence: "Timed cases", comparableWorkload: "Standard service requests", baseline: null, target: 5,
    baselineStart: "2026-11-01", baselineEnd: "2026-11-23", collectionPlan: "Collect ten baseline timings",
    evidenceClass: "Not yet measurable", attribution: "Compare timed cases", limitations: "Small sample", dependencies: ""}],
});

test("observations compare normalized values only against the exact reviewed plan and workstream",()=>{
  const id=randomUUID();
  const bound={...plan,metrics:plan.metrics.map(metric=>({...metric,baseline:10,baselineStart:"2026-10-01",baselineEnd:"2026-10-03",evidenceClass:"System verified" as const,estimateWorkstream:{id,version:2}}))};
  const raw={planMetric:{version:3,kpiId:"processing-time",workstreamId:id},name:"Handling time",unit:"minutes",direction:"decrease",
    owner:"Operations",baseline:10,projected:6,observed:24,baselineStart:"2026-10-01",baselineEnd:"2026-10-03",observationStart:"2026-11-01",observationEnd:"2026-11-05",
    baselineEvidence:{classification:"controlled sample",reference:"First batch",capturedOn:"2026-10-03",method:"Timed jobs"},
    observationEvidence:{classification:"controlled sample",reference:"Second batch",capturedOn:"2026-11-05",method:"Timed jobs"},
    attribution:"medium",dependencies:"Job complexity",comparable:true,sample:{count:4,denominator:4,basis:"per-unit",reviewedOn:"2026-11-06",workload:"Comparable jobs",method:"Time per job"}};
  const schema=ValueReportInput.shape.kpis.element;
  const metric=schema.parse(raw);
  const result=reviewObservation(metric,bound,3)!;
  assert.equal(result.observed,6);
  assert.equal(result.targetVariance,1);
  assert.equal(result.baselineVariance,-4);
  assert.equal(result.forecastVariance,0);
  assert.equal(reviewObservation(metric,bound,4),null);
  assert.equal(reviewObservation({...metric,comparable:false},bound,3)?.targetVariance,null);
  assert.equal(schema.safeParse({...raw,sample:{...raw.sample,denominator:null}}).success,false);
  assert.equal(schema.safeParse({...raw,sample:{...raw.sample,denominator:0}}).success,false);
  const incomplete = schema.parse({...raw, comparable: false, sample: {...raw.sample, denominator: 0}});
  assert.equal(reviewObservation(incomplete,bound,3)?.observed,null);
});

test("PostgreSQL revision routes keep published evidence private and enforce immutable reviewed relationships", {
  skip: !process.env.ATG_INTEGRATION_DATABASE_URL,
}, async () => {
  process.env.DATABASE_URL = process.env.ATG_INTEGRATION_DATABASE_URL;
  const prefix = "final-" + randomUUID();
  const users = await Promise.all(["first", "other"].map(name => prisma.user.create({data: {
    email: prefix + name + "@example.invalid", client: {create: {company: name}},
  }, include: {client: true}})));
  const clientId = users[0]!.client!.id;
  const otherId = users[1]!.client!.id;
  const intake = await prisma.discoveryIntake.create({data: {clientId, consentGiven: true, expiresAt: new Date("2030-01-01")}});
  const auth: RequestHandler = (req, _res, next) => {
    const mode = req.get("x-fixture");
    if (mode) (req as AuthedRequest).atgUser = {id: users[0]!.id, clientId: mode === "other" ? otherId : clientId,
      role: mode === "admin" || mode === "impersonator" ? "ADMIN" : "CLIENT", isImpersonating: mode === "impersonator"} as AuthedRequest["atgUser"];
    next();
  };
  const app = express();
  app.use(express.json());
  app.use(createEngagementWorkspaceRouter([auth], [auth]));
  app.use(createOperationsRouter(auth));
  app.use(createPortalRouter(auth));
  const api = request(app);
  const base = "/admin/clients/" + clientId + "/engagement-workspace/" + intake.id;
  const save = (kind: string, content: unknown, expectedVersion = 0) =>
    api.put(base + "/" + kind).set("x-fixture", "admin").send({content, expectedVersion});
  const publish = (kind: string, period?: string, expectedVersion = 1) =>
    api.post(base + "/" + kind + "/publish").set("x-fixture", "admin").send({expectedVersion, period});
  const client = (mode = "client") => api.get("/client/engagement-workspace").set("x-fixture", mode);
  const suppressionHost = prefix + ".example.invalid";
  try {
    const call = await prisma.fitCallOutcome.create({data:{discoveryIntakeId:intake.id,revision:2,status:"completed",
      snapshots:{create:[{revision:1,answersJson:"{}",status:"draft",recordedAt:new Date()},
        {revision:2,answersJson:"{}",status:"completed",recordedAt:new Date()}]}}});
    const original = {sourceFitCall:{id:call.id,revision:2},reassessment:{reviewedOn:"2026-11-01",cadenceDays:90},title: "Readiness", period: "2026-10", scores, summary: "Reviewed client findings", recommendations: []};
    for(const sourceFitCall of [{id:call.id,revision:3},{id:call.id,revision:1},{id:"unrelated-call",revision:2}]){
      assert.equal((await save("readiness",{...original,sourceFitCall})).status,409);
    }
    assert.equal((await save("readiness", original)).status, 201);
    assert.equal((await publish("readiness", original.period)).status, 201);
    assert.equal((await save("readiness", {...original, summary: "Updated" }, 2)).status, 201);
    assert.equal((await publish("readiness", original.period, 3)).status, 201);
    const visible = (await client()).body;
    assert.equal(visible.readinessBaselines[0].version, 2);
    assert.doesNotMatch(JSON.stringify(visible.readinessBaselines),/sourceFitCall|reassessment/);
    assert.equal(visible.records[0].version, 4);
    assert.ok(!JSON.stringify(visible).includes("confidential reference"));
    assert.equal((await client("other")).body.records.length, 0);
    assert.equal((await client("impersonator")).status, 403);

    assert.equal((await save("measurement", plan)).status, 201);
    assert.equal((await publish("measurement")).status, 201);
    const approvedAt = new Date();
    const proposal = await prisma.discoveryProposal.create({data: {discoveryIntakeId: intake.id, status: "approved", approvedAt,
      investment: JSON.stringify(reviewedInvestment({workstreams: [{label: "Setup", amount: "100"}], installments: [{label: "Final", amount: "100"}]}))}});
    const binding = newContractBinding({proposalId: proposal.id, approvedAt: approvedAt.toISOString(), statementOfWorkDigest: "fixture",
      measurementVersion: 2, additionalHourlyCents: 10000, slaVersion: null, estimateVersion: null, opportunities: []});
    await prisma.engagementRevision.create({data: {clientId, workspace: intake.id, kind: "contract-binding", version: 1,
      status: "internal", content: JSON.stringify(binding), actorUserId: users[0]!.id}});
    assert.equal((await save("measurement", {...plan, title: "Reforecast"}, 2)).status, 201);
    assert.equal((await publish("measurement", undefined, 3)).status, 201);
    assert.equal((await contractBindingFor(prisma, {clientId, workspace: intake.id}, proposal.id))?.measurementVersion, 2);
    const quote = (await api.get("/portal/proposal").set("x-fixture", "client")).body.proposal;
    assert.equal(quote.commercialTerms.measurement.content.title, plan.title);
    assert.ok(!JSON.stringify(quote).includes("estimateVersion"));
    const accept = (digest?: string) => api.post("/portal/proposal/accept").set("x-fixture", "client")
      .send({proposalId: proposal.id, approvedAt: approvedAt.toISOString(), bindingDigest: digest});
    assert.equal((await accept()).status, 409);
    assert.equal((await accept(binding.digest)).status, 200);

    assert.equal((await save("financial", financial)).status, 201);
    assert.equal((await publish("financial", financial.reference)).status, 201);
    const second = {...financial, reference: "BEN-002", financialPeriod: "2026-11", sourceRecord: " INVOICE-101 "};
    assert.equal((await save("financial", second)).status, 201);
    assert.equal((await publish("financial", second.reference)).status, 409);
    assert.equal((await save("financial", {...financial, attributableCents: 7000}, 2)).status, 422);
    assert.equal((await save("financial", {...financial, attributableCents: 7000, adjustmentReason: "Corrected source total"}, 2)).status, 201);
    assert.equal((await publish("financial", financial.reference, 3)).status, 201);
    const finance = (await client()).body.finance[0];
    assert.equal(finance.verifiedBenefitCents, 7000);
    assert.equal(finance.contractedFeeCents, 10000);
    assert.ok(!JSON.stringify(finance).includes(financial.sourceRecord));

    const report = {period: "2026-11", summary: "Review <script>private draft</script>", limitations: "Small sample", nextSteps: "Continue",
      kpis: [{name: "Processing time", unit: "minutes", direction: "decrease", owner: "Client",
        baseline: null, projected: 5, observed: null, baselineStart: "2026-10-01", baselineEnd: "2026-10-07",
        observationStart: "2026-11-01", observationEnd: "2026-11-07", baselineEvidence: null, observationEvidence: null,
        attribution: "unassessed", comparable: false, dependencies: "Baseline collection"}],
      projectedCapacityHours: null, projectedCashCents: null, realized: [], actualCostCents: null, actualCostEvidence: null};
    const printRoute = "/client/engagement-workspace/" + intake.id + "/value/2026-11/";
    assert.equal((await save("value", report)).status, 201);
    assert.equal((await api.get(printRoute + "1/print").set("x-fixture", "client")).status, 404);
    assert.equal((await publish("value", report.period)).status, 201);
    const View = await api.get(printRoute + "2/print").set("x-fixture", "client");
    assert.equal(View.status, 200);
    assert.match(View.text, /Measurement plan revision 2/);
    assert.match(View.text, /&lt;script&gt;private draft/);
    assert.doesNotMatch(View.text, /<script>/);
    assert.equal((await api.get(printRoute + "2/print").set("x-fixture", "other")).status, 404);

    const ops = buildOperatingPlan(null);
    const workflows = [{...ops.workflows[0]!, id: "website-delivery", realm: "business", status: "configured",
      authorization: {contextVersion: 1, approvedOn: "2026-11-25", reference: "external signed scope", scope: "website"}}];
    await prisma.operatingPlan.create({data: {clientId, content: JSON.stringify({...ops, workflows})}});
    await prisma.businessContextVersion.create({data: {clientId, content: JSON.stringify({...cleared(clientId), version: 2}),
      version: 2, actorUserId: users[0]!.id}});
    const opsBase = "/admin/clients/" + clientId + "/operations";
    assert.equal((await api.post(opsBase + "/publish").set("x-fixture", "admin").send({version: 1})).status, 409);
    assert.equal((await api.post(opsBase + "/publish").set("x-fixture", "impersonator").send({version: 1})).status, 403);

    await suppressProspect(prisma, suppressionKeys(suppressionHost, "Office@" + suppressionHost), users[0]!.id, "fixture");
    await suppressProspect(prisma, suppressionKeys(suppressionHost), users[0]!.id, "repeat");
    assert.equal(await prisma.atgProspectSuppression.count({where: {key: {contains: suppressionHost}}}), 2);
    assert.equal(await isSuppressed(prisma, suppressionKeys("unrelated.example", "office@" + suppressionHost)), true);
  } finally {
    await prisma.atgProspectSuppression.deleteMany({where: {key: {contains: suppressionHost}}});
    await prisma.discoveryProposal.deleteMany({where: {discoveryIntakeId: intake.id}});
    await prisma.discoveryIntake.deleteMany({where: {id: intake.id}});
    await prisma.client.deleteMany({where: {id: {in: [clientId, otherId]}}});
    await prisma.user.deleteMany({where: {id: {in: users.map(user => user.id)}}});
    await prisma.$disconnect();
  }
});

test("P3 publishes and reopens the original normalized KPI, reconciled cash and SLA cutoffs", {
  skip: !process.env.ATG_INTEGRATION_DATABASE_URL,
}, async () => {
  process.env.DATABASE_URL = process.env.ATG_INTEGRATION_DATABASE_URL;
  const access = {
    ATG_LIVE_QUOTE_PAYMENTS: "true", ATG_QUOTE_STRIPE_LIVE_KEY: "sk_live_synthetic",
    ATG_QUOTE_STRIPE_LIVE_WEBHOOK_SECRET: "whsec_p3_fixture", ATG_TEST_QUOTE_PAYMENTS: "false",
  };
  const before = Object.fromEntries(Object.keys(access).map(key => [key, process.env[key]]));
  Object.assign(process.env, access);
  const [owner, other] = await Promise.all(["operator", "other"].map(name => prisma.user.create({
    data: {email: randomUUID() + "@example.invalid", client: {create: {company: name}}}, include: {client: true},
  })));
  const clientId = owner!.client!.id;
  const prospect = await prisma.atgProspect.create({data: {domain: "funnel-" + randomUUID() + ".example",
    businessName: "Synthetic acquisition", website: "https://example.invalid", createdAt: new Date("2025-10-01T00:00:00Z")}});
  const intake = await prisma.discoveryIntake.create({data: {clientId, prospectId: prospect.id, consentGiven: true, expiresAt: new Date("2030-01-01")}});
  const approvedAt = new Date("2025-09-16T14:00:00Z");
  const investment = reviewedInvestment({workstreams: [{label: "Requests", amount: "1000"}], installments: [{label: "Initial", amount: "1000"}]});
  const proposal = await prisma.discoveryProposal.create({data: {discoveryIntakeId: intake.id, status: "approved", approvedAt,
    investment: JSON.stringify(investment)}});
  const scope = {clientId, workspace: intake.id};
  const auth: RequestHandler = (req, _res, next) => {
    const mode = req.get("x-fixture");
    const user = mode === "other" ? other! : owner!;
    if (mode) (req as AuthedRequest).atgUser = {
      id: user.id, clientId: user.client!.id, role: mode === "admin" ? "ADMIN" : "CLIENT", isImpersonating: false,
    } as AuthedRequest["atgUser"];
    next();
  };
  const app = express().post("/stripe/live", express.raw({type: "application/json"}), quoteLiveWebhook)
    .use(express.json(), createEngagementWorkspaceRouter([auth], [auth]), createPortalRouter(auth), createDeliveryMilestonesRouter([auth]), createOwnerMetricsRouter(auth), createProspectingRouter(auth));
  const api = request(app);
  const base = "/admin/clients/" + clientId + "/engagement-workspace/" + intake.id;
  const clientBase = "/client/engagement-workspace/" + intake.id + "/value/";
  const save = (kind: string, content: unknown, expectedVersion = 0) =>
    api.put(base + "/" + kind).set("x-fixture", "admin").send({content, expectedVersion}).expect(201);
  const publish = (kind: string, period?: string, expectedVersion = 1) =>
    api.post(base + "/" + kind + "/publish").set("x-fixture", "admin").send({expectedVersion, period}).expect(201);
  const sign = new Stripe("sk_test_fixture");
  const webhook = async (id: string, type: string, at: string, object: object, prior?: number) => {
    const payload = JSON.stringify({id, type, livemode: true, created: Date.parse(at) / 1000,
      data: {object, previous_attributes: prior === undefined ? undefined : {amount_refunded: prior}}});
    await api.post("/stripe/live").set("Content-Type", "application/json")
      .set("Stripe-Signature", sign.webhooks.generateTestHeaderString({payload, secret: access.ATG_QUOTE_STRIPE_LIVE_WEBHOOK_SECRET}))
      .send(payload).expect(200);
  };

  try {
    const estimate = {label: "Requests", engagement: "project", months: 1, internalHourlyCents: 4321, additionalHourlyCents: 10000,
      sharedSetupCents: 0, sharedMonthlyCents: 0, monthlyReserveCents: 0, contingencyPercent: 0, marginPercent: 50, slaCoverage: "Contract coverage",
      workstreams: [{label: "Requests", serviceId: "workflow-engineering", quantity: 1, complexity: "medium",
        discovery: 1, implementation: 2, testing: 1, documentation: 1, training: 1, advisory: 0, support: 0, monitoring: 0,
        setupDirectCents: 0, monthlyDirectCents: 0, setupFeeCents: 100000, monthlyFeeCents: 0}]};
    const saved = await save("estimate", {source: null, input: estimate, formulaVersion: 1});
    const workstreamId = saved.body.content.input.workstreams[0].workstreamId;
    const milestone = {sequence: 1, title: "Review request queue", deliverable: "Route a synthetic request",
      estimateWorkstream: {workstreamId, estimateVersion: saved.body.version, label: "Requests"}};
    await prisma.discoveryProposal.update({where: {id: proposal.id},
      data: {deliveryPlanJson: JSON.stringify({source: "approved_proposal", milestones: [milestone]})}});
    const initialMeasure = {...plan, evaluationOn: "2025-10-01", forecast: {
      ...assumption, monthlyWorkload: 150, minutesPerUnit: 8, hourlyCostCents: 3000,
      conservative: {...scenario, incrementalMonthlyRevenueCents: 0, realizablePercent: 0, reductionPercent: 10},
      expected: {...scenario, incrementalMonthlyRevenueCents: 0, realizablePercent: 0, reductionPercent: 25},
      optimistic: {...scenario, incrementalMonthlyRevenueCents: 0, realizablePercent: 0, reductionPercent: 50},
    }, metrics: [{...plan.metrics[0]!, baseline: 8, target: 5, baselineStart: "2025-09-01", baselineEnd: "2025-09-15",
      evidence: "Private KPI source", evidenceClass: "System verified", estimateWorkstream: {id: workstreamId, version: saved.body.version}}]};
    await save("measurement", initialMeasure);
    await publish("measurement");
    const targets = {definition: "Reviewed request", response: "120 minutes", updates: "Daily", restoration: "240 minutes"};
    const terms = {responseMinutes: 120, restorationMinutes: 240};
    const sla = {title: "Fixture coverage", atgParty: "ATG", clientParty: "Client", contractReference: "SOW 1", effectiveDate: "2025-09-16",
      term: "Six months", scope: "Requests", deliverables: "Monitoring", exclusions: "Excluded dates", dependencies: "Authorization",
      timezone: "America/Denver", coverage: "Weekdays 09:00 to 17:00", channels: "Portal",
      severity: {P1: targets, P2: targets, P3: targets, P4: targets}, measurementClock: "Covered minutes from report",
      availabilityAndMaintenance: "Documented service", governance: "Reviewed access", responsibilities: "Operator response",
      reporting: "Monthly", commercialTerms: "Accepted scope", includedHours: 6, additionalHourlyCents: 10000,
      changeAuthorization: "Written only", escalation: "Operator", terminationAndHandoff: "As agreed",
      calendar: {intervals: ["Mon", "Tue", "Wed", "Thu", "Fri"].map(day => ({day, startMinute: 540, endMinute: 1020})),
        excludedDates: ["2025-11-03"], targets: {P1: terms, P2: terms, P3: terms, P4: terms}}};
    await save("sla", sla);
    await publish("sla");
    await api.post(base + "/sla/execute").set("x-fixture", "admin").send({
      expectedVersion: 2, executedOn: "2025-09-16", signatureReference: "Private SLA signature",
    }).expect(201);
    const binding = newContractBinding({proposalId: proposal.id, approvedAt: approvedAt.toISOString(), statementOfWorkDigest: "p3-fixture",
      measurementVersion: 2, additionalHourlyCents: 10000, slaVersion: 3, estimateVersion: saved.body.version, opportunities: []});
    await prisma.engagementRevision.create({data: {...scope, kind: "contract-binding", version: 1, status: "internal",
      content: JSON.stringify(binding), actorUserId: owner!.id}});
    await api.post("/portal/proposal/accept").set("x-fixture", "client")
      .send({proposalId: proposal.id, approvedAt: approvedAt.toISOString(), bindingDigest: binding.digest}).expect(200);

    const consultation = await prisma.consultation.create({data: {clientId, title: "Fixture implementation review"}});
    const assignMilestone = "/admin/clients/" + clientId + "/discovery/" + intake.id + "/delivery/1";
    const assignment = {consultationId: consultation.id, owner: "ADMIN", dueAt: "2025-10-30", clientVisible: true, done: true,
      evidenceReference: "private-delivery-proof", expectedUpdatedAt: null};
    const acceptedAssignment = (await api.put(assignMilestone).set("x-fixture", "admin").send(assignment).expect(200)).body;
    const authorizedChange = {reference: "CO-P4", title: "Additional review", scope: "Queue governance review", reason: "Reviewed",
      timeline: "October", acceptance: "Client authorization", includedHours: 2, additionalHourlyCents: 10000,
      additionalFeeCents: 20000, commercialTerms: "Manual approval"};
    await save("change", authorizedChange);
    await publish("change", authorizedChange.reference);
    const backlog = {reference: "OP-P4", title: "Review queued work", scores: opportunityScores,
      validatedFacts: "Queue example reviewed", assumptions: "", missingInformation: "", recommendation: "Recheck owner", adjustmentReason: ""};
    await save("opportunity", backlog);
    await publish("opportunity", backlog.reference);
    const objectiveId = randomUUID();
    const time = (minutes: number, status: string) => ({id: randomUUID(), on: "2025-10-05", objectiveId, minutes,
      status, evidence: "private-advisory-timesheet", ...(status === "approved-additional" ? {changeReference: authorizedChange.reference} : {})});
    const advisory = {title: "Reviewed roadmap", objectives: "Improve queue ownership", meetingCadence: "Monthly", decisionOwner: "Client",
      scope: "Review", exclusions: "Replacement", includedHours: 2, hoursUsed: 0, period: "2025-10", nextReview: "2025-11-30",
      roadmap: [{item: "Audit queue", owner: "Client", due: "2025-11-30", status: "planned"}],
      decisions: [{date: "2025-10-05", decision: "Retain queue routing", owner: "Client", objectiveId}],
      vendors: [{name: "Queue platform", purpose: "Route approved work", owner: "Client", reviewDate: "2025-11-30",
        objectiveId, spendCents: 2000, sourceReference: "private-vendor-reconciliation"}],
      review: {objectives: [{id: objectiveId, title: "Queue ownership", owner: "Client", due: "2025-10-30",
        status: "achieved", measurement: {version: 2, kpiId: "processing-time", workstreamId}, opportunity: {reference: backlog.reference, version: 2},
        evidence: "private-outcome-source", clientOutcome: "Reviewed queue ownership outcome"}],
        meetings: [{on: "2025-10-05", title: "October executive review", objectiveId, summary: "Review the queue evidence"}],
        time: [time(60, "included"), time(30, "pending"), time(90, "approved-additional")],
        obligations: [{title: "Review queue reports", owner: "Client", due: "2025-11-30", status: "open"}],
        renewal: {reviewOn: "2025-12-05", noticeOn: "2025-11-25", status: "review", summary: "Review progress and decide on renewal"}}};
    await save("advisory", advisory);
    await api.post(base + "/advisory/publish").set("x-fixture", "admin").send({expectedVersion: 1, period: advisory.period}).expect(422);
    await api.post("/client/engagement-workspace/change/accept").set("x-fixture", "client")
      .send({workspace: intake.id, reference: authorizedChange.reference, expectedVersion: 2, authorized: true}).expect(200);
    await publish("advisory", advisory.period);
    const clientReview = (await api.get("/client/engagement-workspace").set("x-fixture", "client").expect(200)).body.records
      .find((row: {kind: string}) => row.kind === "advisory");
    assert.deepEqual(clientReview.utilization, {allocatedHours: 2, includedHours: 1, pendingHours: .5, approvedAdditionalHours: 1.5});
    assert.equal(clientReview.strategicReview.objectives[0].clientOutcome, "Reviewed queue ownership outcome");
    assert.doesNotMatch(JSON.stringify(clientReview), /private-advisory|private-outcome|private-vendor/);

    const installment = await prisma.quoteInstallment.create({data: {clientId, proposalId: proposal.id,
      stage: 0, amountCents: 100000, liveMode: true, authorizedAt: approvedAt}});
    const metadata = {entryId: installment.id, proposalId: proposal.id, attempt: "1", kind: "atg_live_quote"};
    await webhook("evt-p3-receipt", "checkout.session.completed", "2025-10-31T20:00:00Z", {
      id: "cs-private-" + installment.id, mode: "payment", currency: "usd", payment_status: "paid",
      metadata, client_reference_id: clientId, amount_total: 100000, livemode: true, invoice: "in-private-p3",
    });
    const refund = {metadata, livemode: true, currency: "usd", amount: 100000, amount_refunded: 20000};
    await webhook("evt-private-refund", "charge.refunded", "2025-11-03T16:00:00Z", refund, 0);
    await webhook("evt-private-refund", "charge.refunded", "2025-11-03T16:00:00Z", refund, 0);
    assert.equal(await prisma.quoteRefundEvent.count({where: {installmentId: installment.id}}), 1);

    const payment = {...financial, reference: "PAY-P3", financialPeriod: "2025-10", category: "engagement-payment",
      grossCents: 100000, attributableCents: 100000, capturedOn: "2025-10-31", sourceRecord: "private-bank-receipt"};
    await save("financial", payment);
    await publish("financial", payment.reference);
    await save("financial", {...payment, paymentLink: installment.id, adjustmentReason: "Matched the provider receipt"}, 2);
    await publish("financial", payment.reference, 3);
    const benefit = {...financial, reference: "BEN-P3", financialPeriod: "2025-10", capturedOn: "2025-10-31",
      sourceRecord: "private-benefit-evidence", grossCents: 30000, attributableCents: 30000};
    await save("financial", benefit);
    await publish("financial", benefit.reference);
    const expense = {...benefit, reference: "EXP-P3", category: "operating-expense", sourceRecord: "private-expense-evidence",
      grossCents: 10000, attributableCents: 10000};
    await save("financial", expense);
    await publish("financial", expense.reference);

    const incident = {reference: "INC-P3", title: "Request queue paused", slaVersion: 3, severity: "P1", reportedAt: "2025-10-31T21:00:00Z",
      acknowledgedAt: "2025-10-31T21:15:00Z", respondedAt: "2025-11-04T17:00:00Z", restoredAt: "2025-11-04T18:00:00Z",
      resolvedAt: "2025-11-04T18:30:00Z", pauses: [{from: "2025-10-31T21:30:00Z", to: "2025-10-31T22:00:00Z",
        reason: "Authorized client pause", authorizationReference: "private-pause-authorization"}],
      escalations: "", exceptions: "", evidence: "private-incident-evidence"};
    await save("sla-incident", incident);
    await publish("sla-incident", incident.reference);
    const baselineReadiness = {period: "2025-09", title: "Initial readiness", scores, summary: "Reviewed readiness baseline", recommendations: []};
    await save("readiness", baselineReadiness);
    await publish("readiness", baselineReadiness.period);
    const currentReadiness = {...baselineReadiness, period: "2025-10", title: "October readiness",
      scores: {...scores, team: {score: null, evidence: "Private internal team review"}}};
    await save("readiness", currentReadiness);
    await publish("readiness", currentReadiness.period);
    const search = {property: "sc-domain:example.invalid", baselineReference: "Manual baseline", currentReference: "Manual monthly export"};
    const baseSearch = {start: "2025-09-01", end: "2025-09-07", clicks: 25, impressions: 100, ctr: .25, averagePosition: 10};
    const currentSearch = {...baseSearch, start: "2025-10-01", end: "2025-10-07", clicks: 30, ctr: .3};
    const seo = {period: "2025-10", gsc: search, ga4: null, previous: {searchConsole: baseSearch}, current: {searchConsole: currentSearch},
      notes: "Reviewed equal windows", actions: [], aeo: [{question: "Which approved business serves the area?", platform: "Synthetic answer engine",
        sampledOn: "2025-10-06", locationContext: "Test locale", observedMention: true, citations: [], limitations: "Test sample",
        queryReference: "LOCAL-1", queryVersion: 1}], querySet: {reference: "LOCAL", version: 1}};
    await save("seo", seo);
    await publish("seo", seo.period);
    const sampleEvidence = {classification: "system export", reference: "private-kpi-export", capturedOn: "2025-10-08", method: "private-system-query"};
    const report = {period: "2025-10", summary: "October outcomes",
      financialCoverage: {collections: "reviewed-complete", expenses: "partial", benefits: "partial", limitations: "Additional cost sources are pending"}, limitations: "Reviewed subset of records", nextSteps: "Review",
      kpis: [{name: "Processing time", unit: "minutes", direction: "decrease", owner: "Client",
        planMetric: {version: 2, kpiId: "processing-time", workstreamId}, baseline: 8, projected: 6, observed: 120,
        baselineStart: "2025-09-01", baselineEnd: "2025-09-15", observationStart: "2025-10-01", observationEnd: "2025-10-07",
        baselineEvidence: {...sampleEvidence, capturedOn: "2025-09-15"}, observationEvidence: sampleEvidence,
        sample: {count: 20, denominator: 20, basis: "per-unit", workload: "Standard completed requests", method: "private-sample-method", reviewedOn: "2025-10-08"},
        attribution: "medium", comparable: true, dependencies: "Same working case mix"}],
      sections: {implementation: "Queue routing accepted", operationalHealth: "Monitor reviewed incidents", roadmap: "Extend review",
        methodology: "Normalize by completed requests", verifiedCapacityHours: null, capacityEvidence: null},
      projectedCapacityHours: null, projectedCashCents: null, realized: [], actualCostCents: null, actualCostEvidence: null};
    await save("value", report);
    await publish("value", report.period);
    const november = {...report, period: "2025-11", summary: "November outcomes", kpis: report.kpis.map(row => ({
      ...row, observationStart: "2025-11-01", observationEnd: "2025-11-07", observationEvidence: {...sampleEvidence, capturedOn: "2025-11-08"},
      sample: {...row.sample, reviewedOn: "2025-11-08"},
    }))};
    await save("value", november);
    await publish("value", november.period);

    const load = (month: string, version = 2, who = "client") =>
      api.get(clientBase + month + "/" + version).set("x-fixture", who);
    const october = (await load(report.period).expect(200)).body.reviewedEvidence;
    const nov = (await load(november.period).expect(200)).body.reviewedEvidence;
    assert.deepEqual(october.readiness, {
      baseline: {period: "2025-09", version: 2, score: 100, coverage: 6},
      current: {period: "2025-10", version: 2, score: null, coverage: 5},
    });
    assert.deepEqual(october.kpiCoverage, {compared: 1, atTarget: 0, total: 1});
    assert.equal(october.delivery[0].workstreamId, workstreamId);
    assert.equal(october.delivery[0].done, true);
    assert.equal(october.roadmap.version, 2);
    assert.equal(october.roadmap.entries[0].status, "planned");
    assert.equal(october.roadmap.strategicReview.objectives[0].clientOutcome, "Reviewed queue ownership outcome");
    const observation = october.observations[0];
    assert.deepEqual([observation.version, observation.baseline, observation.target, observation.observed,
      observation.baselineVariance, observation.targetVariance, observation.forecastVariance], [2, 8, 5, 6, -2, 1, 0]);
    assert.deepEqual(Object.values(october.forecasts).map(row => (row as {capacityHours: number}).capacityHours), [2, 5, 10]);
    assert.deepEqual(october.cash.cashPeriods, [{period: "2025-10", receivedCents: 100000, refundedCents: 0, netCents: 100000, records: 1}]);
    assert.deepEqual([nov.cash.grossCashReceivedCents, nov.cash.cashRefundedCents, nov.cash.collectedCents, nov.cash.matchedRecords],
      [100000, 20000, 80000, 1]);
    assert.deepEqual(nov.cash.cashPeriods[1], {period: "2025-11", receivedCents: 0, refundedCents: 20000, netCents: -20000, records: 1});
    assert.equal(october.finance.investmentCents, 110000);
    assert.equal(nov.finance.investmentCents, 90000);
    assert.ok(Math.abs(nov.finance.roiPercent - (-200 / 3)) < 0.00001);
    assert.deepEqual(october.slaCoverage.response, {met: 0, breached: 0, open: 1, unknown: 0});
    assert.deepEqual(nov.slaCoverage.restoration, {met: 1, breached: 0, open: 0, unknown: 0});
    const firstSla = october.incidents[0];
    assert.deepEqual([firstSla.version, firstSla.slaVersion, firstSla.timing.asOf, firstSla.timing.elapsedCoveredMinutes,
      firstSla.timing.response, firstSla.timing.responseStatus, firstSla.timing.restorationStatus],
      [2, 3, "2025-11-01T06:00:00.000Z", 90, null, "open", "open"]);
    assert.equal(firstSla.timing.responseDeadline, "2025-11-04T16:30:00.000Z");
    assert.equal(firstSla.timing.restorationDeadline, "2025-11-04T18:30:00.000Z");
    const liveSla = (await api.get(base + "/sla-incident/performance").set("x-fixture", "admin").expect(200)).body.incidents;
    assert.equal(liveSla[0].timing.restoration, 210);
    assert.doesNotMatch(JSON.stringify(liveSla), /private-incident|private-pause/);
    const secondSla = nov.incidents[0].timing;
    assert.deepEqual([secondSla.asOf, secondSla.elapsedCoveredMinutes, secondSla.response, secondSla.restoration,
      secondSla.resolution, secondSla.responseStatus, secondSla.restorationStatus],
      ["2025-12-01T07:00:00.000Z", 240, 150, 210, 240, "breached", "met"]);

    await save("measurement", {...initialMeasure, metrics: [{...initialMeasure.metrics[0], baseline: 9}], amendment: {
      priorVersion: 2, effectiveMonth: "2025-11", authorizedOn: "2025-10-31", authorizationReference: "private-written-approval",
      reason: "Revalidated baseline on the amended operating procedure",
    }}, 2);
    await publish("measurement", undefined, 3);
    await save("financial", {...expense, grossCents: 15000, attributableCents: 15000, adjustmentReason: "Corrected operating expense"}, 2);
    await publish("financial", expense.reference, 3);
    await save("sla-incident", {...incident, respondedAt: "2025-11-04T16:15:00Z"}, 2);
    await publish("sla-incident", incident.reference, 3);
    await api.put(assignMilestone).set("x-fixture", "admin").send({...assignment, done: false,
      expectedUpdatedAt: acceptedAssignment.updatedAt}).expect(200);
    await save("advisory", {...advisory, roadmap: advisory.roadmap.map(row => ({...row, status: "done"}))}, 2);
    await publish("advisory", advisory.period, 3);
    await save("value", {...report, summary: "October amended"}, 2);
    await publish("value", report.period, 3);

    await save("value", {...november, summary: "November amended", kpis: november.kpis.map(row => ({
      ...row, baseline: 9, planMetric: {...row.planMetric, version: 4},
    }))}, 2);
    await publish("value", november.period, 3);
    const amendedNovember = (await load(november.period, 4).expect(200)).body.reviewedEvidence;
    assert.equal(amendedNovember.measurementVersion, 4);
    assert.equal(amendedNovember.observations[0].baselineVariance, -3);
    assert.equal(amendedNovember.incidents[0].timing.response, 105);
    assert.deepEqual((await load(november.period).expect(200)).body.reviewedEvidence, nov);

    assert.deepEqual((await api.get(clientBase + report.period).set("x-fixture", "client").expect(200)).body.revisions, [4, 2]);
    const original = (await load(report.period).expect(200)).body;
    assert.deepEqual(original.reviewedEvidence, october);
    assert.equal(original.content.summary, report.summary);
    assert.doesNotMatch(JSON.stringify(original), /private-|evt-private|internalHourlyCents|4321/);
    const history = await api.get(base + "/value/history").query({period: report.period}).set("x-fixture", "admin").expect(200);
    const [current, old] = [4, 2].map(version => history.body.records.find((row: {version: number}) => row.version === version));
    assert.equal(current.reviewedEvidence.finance.investmentCents, 115000);
    assert.equal(current.reviewedEvidence.delivery[0].done, false);
    assert.equal(current.reviewedEvidence.roadmap.version, 4);
    assert.deepEqual(old.reviewedEvidence.sources.assignments, [{id: acceptedAssignment.id, updatedAt: acceptedAssignment.updatedAt}]);
    assert.equal(old.reviewedEvidence.finance.investmentCents, 110000);
    assert.deepEqual(old.reviewedEvidence.sources.finance.find((item: {reference: string}) => item.reference === payment.reference), {reference: "PAY-P3", version: 4, financialPeriod: "2025-10"});
    assert.equal(old.reviewedEvidence.sources.provider[0].installmentId, installment.id);
    assert.equal(old.reviewedEvidence.sources.provider[0].refundEventIds.length, 0);
    const print = await api.get(clientBase + report.period + "/2/print").set("x-fixture", "client").expect(200);
    assert.match(print.text, /\$1,000\.00 gross receipts · \$0\.00 refunds · \$1,000\.00 net collections/);
    assert.match(print.text, /90 covered minutes as of 2025-11-01T06:00:00.000Z/);
    assert.match(print.text, /<td>8<\/td><td>6<\/td><td>6<\/td><td>minutes per unit<\/td>/);
    assert.equal(print.text.match(/<section>/g)?.length, 9);
    assert.match(print.text, /Route a synthetic request · Complete/);
    assert.match(print.text, /Advisory revision 2/);
    assert.match(print.text, /Search Console clicks 25 to 30/);
    assert.match(print.text, /Reviewed queue ownership outcome/);
    assert.match(print.text, /expenses partial/);
    assert.doesNotMatch(print.text, /October amended|private-|4321/);
    const adminPrint = await api.get(base + "/value/" + report.period + "/2/print").set("x-fixture", "admin").expect(200);
    assert.equal(adminPrint.text, print.text);
    await load(report.period, 2, "other").expect(404);
    await api.get(clientBase + report.period + "/2/print").set("x-fixture", "other").expect(404);

    const source = {...financial, financialPeriod: "2025-12", capturedOn: "2025-12-05", eventOn: "2025-12-05"};
    const invoice = {...source, reference: "INV-P3", category: "engagement-invoice", sourceRecord: "private-manual-invoice",
      grossCents: 50000, attributableCents: 50000};
    await save("financial", invoice);
    await publish("financial", invoice.reference);
    const partial = {...source, reference: "PARTIAL-P3", category: "engagement-payment", paymentInvoice: invoice.reference,
      sourceRecord: "private-manual-receipt", grossCents: 12500, attributableCents: 12500};
    await save("financial", partial);
    await publish("financial", partial.reference);
    const reverse = {...partial, reference: "REV-P3", reversalOf: partial.reference, sourceRecord: "private-refund-receipt",
      grossCents: -2500, attributableCents: -2500, adjustmentReason: "Reviewed partial cash reversal"};
    await save("financial", reverse);
    await publish("financial", reverse.reference);
    const cost = {...source, reference: "COST-P3", category: "delivery-cost", title: "private-delivery-cost", sourceRecord: "private-delivery-ledger",
      financialPeriod: "2025-10", eventOn: "2025-10-29", grossCents: 25000, attributableCents: 25000, delivery: {kind: "implementation", hours: 5, benchmarkApprovalReference: "private-benchmark-approval"}};
    await save("financial", cost);
    await publish("financial", cost.reference);
    const event = (to: string, evidence: object = {}) => ({entity: "AtgProspect", entityId: prospect.id,
      action: "ATG_PROSPECT_UPDATE", meta: JSON.stringify({from: "TEST", to, ...evidence}), createdAt: new Date("2025-10-15T00:00:00Z")});
    await prisma.auditLog.createMany({data: [event("APPROVED"), event("REPLIED", {outboundMessageId: "message-1", replyDisposition: "positive"}),
      event("REPLIED", {outboundMessageId: "message-1", replyDisposition: "positive"}), event("CONTACTED")]});
    await api.get("/admin/prospecting/funnel").query({period: "2025-10"}).set("x-fixture", "client").expect(403);
    const funnel = (await api.get("/admin/prospecting/funnel").query({period: "2025-10", cohort: "2025-10"}).set("x-fixture", "admin").expect(200)).body;
    assert.deepEqual([funnel.cohortSize, funnel.totals.approved, funnel.totals.positiveReply, funnel.totals.confirmedSent], [1, 1, 1, undefined]);
    assert.equal(funnel.rows[0].netCashCents, 100000);
    const ownerPath = "/admin/owner-metrics";
    await api.get(ownerPath).query({period: "2025-10"}).set("x-fixture", "client").expect(403);
    await api.get(ownerPath).query({period: "2025-19"}).set("x-fixture", "admin").expect(422);
    const ownerOctoberPeriod = (await api.get(ownerPath).query({period: "2025-10"}).set("x-fixture", "admin").expect(200)).body.periodFinance;
    assert.deepEqual(ownerOctoberPeriod.benchmark, {sampleSize: 1, averageHours: null, averageCostCents: null});
    assert.doesNotMatch(JSON.stringify(ownerOctoberPeriod.benchmark), /private-benchmark/);
    const ownerOctober = ownerOctoberPeriod.rows.find((row: {workspace: string}) => row.workspace === intake.id);
    assert.deepEqual([ownerOctober.receivedCents, ownerOctober.refundsCents, ownerOctober.netCashCents,
      ownerOctober.actualCostCents, ownerOctober.contributionCents], [100000, 0, 100000, 25000, 75000]);
    assert.ok(ownerOctober.sources.ledger.some((row: {reference: string}) => row.reference === "PAY-P3"));
    const ownerNovember = (await api.get(ownerPath).query({period: "2025-11"}).set("x-fixture", "admin").expect(200))
      .body.periodFinance.rows.find((row: {workspace: string}) => row.workspace === intake.id);
    assert.deepEqual([ownerNovember.receivedCents, ownerNovember.refundsCents, ownerNovember.netCashCents], [0, 20000, -20000]);
    const ownerDecember = (await api.get(ownerPath).query({period: "2025-12"}).set("x-fixture", "admin").expect(200))
      .body.periodFinance.rows.find((row: {workspace: string}) => row.workspace === intake.id);
    assert.deepEqual([ownerDecember.invoiceCents, ownerDecember.openManualInvoiceCents, ownerDecember.netCashCents], [50000, 40000, 10000]);
    const operatorFinance = (await api.get(base).set("x-fixture", "admin").expect(200)).body;
    assert.deepEqual([operatorFinance.feeReconciliation.manualInvoiceCents, operatorFinance.feeReconciliation.manualInvoiceBalanceCents,
      operatorFinance.feeReconciliation.collectedCents], [50000, 40000, 90000]);
    const internalPeriod = operatorFinance.actualDelivery.find((row: {period: string}) => row.period === "2025-10");
    assert.deepEqual([internalPeriod.costCents, internalPeriod.collectedCents, internalPeriod.contributionCents, internalPeriod.marginPercent],
      [25000, 100000, 75000, 75]);
    const clientWorkspace = (await api.get("/client/engagement-workspace").set("x-fixture", "client").expect(200)).body;
    assert.equal(clientWorkspace.finance[0].investmentCents, 105000);
    assert.doesNotMatch(JSON.stringify(clientWorkspace), /private-delivery-cost|private-delivery-ledger|actualDelivery|private-delivery-proof/);
  } finally {
    await prisma.auditLog.deleteMany({where: {entity: "AtgProspect", entityId: prospect.id}});
    await prisma.atgProspect.delete({where: {id: prospect.id}});
    await prisma.quoteInstallment.deleteMany({where: {proposalId: proposal.id}});
    await prisma.discoveryProposal.delete({where: {id: proposal.id}});
    await prisma.discoveryIntake.delete({where: {id: intake.id}});
    await prisma.client.deleteMany({where: {id: {in: [clientId, other!.client!.id]}}});
    await prisma.user.deleteMany({where: {id: {in: [owner!.id, other!.id]}}});
    for (const [key, value] of Object.entries(before)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    await prisma.$disconnect();
  }
});

test("P4 Guided and DIFY playbooks cover the twelve service-specific implementation paths", () => {
  const owners = new Set<string>();
  for (const service of transformationServices) {
    const option = managedPlaybookOptions.find(row => row.serviceId === service.id)!;
    assert.ok(option, service.id);
    for (const mode of ["guided", "dfy"] as const) {
      const guide = managedPlaybook(service.id, {mode, specification: {id: option.id, version: 1}, reviews: []});
      assert.equal(guide?.stages.length, 8);
      assert.ok(guide?.stages.every(stage => stage.guidance.length > 0 && stage.guidance.every(Boolean)));
      assert.ok(guide?.stages.find(row => row.id === "kickoff")?.guidance.includes(service.kickoff));
      owners.add(guide!.stages[0]!.owner);
    }
  }
  assert.deepEqual([...owners], ["Client operator with ATG guidance", "ATG operator with client approval"]);
});

test("P4 managed activation requires published acceptance, reviews telemetry privately and flags revoked access", {
  skip: !process.env.ATG_INTEGRATION_DATABASE_URL,
}, async () => {
  process.env.DATABASE_URL = process.env.ATG_INTEGRATION_DATABASE_URL;
  const [owner, other] = await Promise.all([0, 1].map(index => prisma.user.create({
    data: {email: randomUUID() + index + "@example.invalid", client: {create: {}}}, include: {client: true},
  })));
  const clientId = owner!.client!.id;
  const admin = "/admin/clients/" + clientId + "/operations";
  const client = "/client/operations";
  const auth: RequestHandler = (req, _res, next) => {
    const mode = req.get("x-fixture");
    const user = mode === "other" ? other! : owner!;
    if (mode) (req as AuthedRequest).atgUser = {id: user.id, clientId: user.client!.id, role: mode === "admin" ? "ADMIN" : "CLIENT",
      isImpersonating: false} as AuthedRequest["atgUser"];
    next();
  };
  const api = request(express().use(express.json(), createOperationsRouter(auth), createAdminRouter(auth)));
  try {
    await prisma.businessContextVersion.create({data: {clientId, version: 1, content: JSON.stringify(cleared(clientId)), actorUserId: owner!.id}});
    const manualPath = "/admin/clients/" + clientId + "/workflows";
    const manual = {name: "Draft output group", description: "Prepared for client review", area: "sales"};
    await api.post(manualPath).set("x-fixture", "admin").send({...manual, status: "live"}).expect(409);
    const draftGroup = (await api.post(manualPath).set("x-fixture", "admin").send({...manual, status: "designing"}).expect(201)).body;
    await api.patch("/admin/workflows/" + draftGroup.id).set("x-fixture", "admin").send({status: "live"}).expect(409);
    await api.post(admin).set("x-fixture", "admin").send({}).expect(201);
    const plan = buildOperatingPlan(null);
    const initial = plan.workflows[0]!;
    const workflow = {...initial, serviceId: "workflow-engineering", realm: "business", status: "tested",
      authorization: {contextVersion: 1, scope: "Test the synthetic request queue", reference: "private-original-authorization", approvedOn: "2025-10-01"},
      checkedAt: "2025-10-06", evidence: "private-operating-logs", platform: "Synthetic account", lastSuccessAt: "2025-10-06",
      clientStatusNote: "Queue smoke test reviewed",
      playbook: {mode: "guided", specification: {id: "route-service-estimates", version: 1},
        reviews: ["kickoff", "access", "testing"].map(stage => ({stage, reviewedOn: "2025-10-06", evidence: "private-stage-evidence"}))}};
    const save = (version: number, workflow: object) => api.put(admin).set("x-fixture", "admin")
      .send({version, internalNotes: "private-plan-notes", content: {...plan, workflows: [workflow as typeof initial]}});
    const publish = (version: number) => api.post(admin + "/publish").set("x-fixture", "admin").send({version});
    const accept = (version: number) => api.post(client + "/accept").set("x-fixture", "client").send({version, confirmed: true});
    const read = (mode = "client") => api.get(client).set("x-fixture", mode).expect(200);
    await save(1, {...workflow, playbook: undefined}).expect(409);
    await save(1, workflow).expect(200);
    await publish(2).expect(200);
    const asLive = {...workflow, status: "live", playbook: {...workflow.playbook,
      reviews: [...workflow.playbook.reviews, ...["acceptance", "training", "handoff", "support"]
        .map(stage => ({stage, reviewedOn: "2025-10-06", evidence: "private-stage-evidence"}))]}};
    await save(2, asLive).expect(409);
    await accept(2).expect(200);
    await save(2, asLive).expect(200);
    await publish(3).expect(200);
    await save(3, {...asLive, id: "renamed-id", serviceId: "digital-transformation", realm: "personal"}).expect(409);
    await save(3, {...asLive, playbook: undefined}).expect(409);
    const visible = (await read()).body;
    assert.equal(visible.playbooks[0].guide.mode, "guided");
    assert.equal(visible.playbooks[0].guide.stages.length, 8);
    assert.deepEqual(visible.governanceHolds, []);
    assert.doesNotMatch(JSON.stringify(visible), /private-original|private-stage|private-plan|private-operating/);

    const path = admin + "/workflows/" + initial.id + "/reviews";
    const record = (expectedVersion: number, review: object) => api.post(path).set("x-fixture", "admin").send({expectedVersion, review});
    const event = {kind: "telemetry", occurredAt: "2025-10-06T12:00:00Z", status: "failed", sourceSystem: "Queue",
      sourceRecord: "queue-private-event", costCents: 250, evidence: "private-failure-trace", clientSummary: "Queue retry needs review"};
    await record(0, event).expect(201);
    await record(1, {...event, sourceRecord: "QUEUE-PRIVATE-EVENT"}).expect(409);
    await record(1, {kind: "proposed", incidentVersion: 1, action: "Review retry configuration",
      evidence: "private-investigation", clientSummary: "Retry settings reviewed"}).expect(201);
    await record(2, {kind: "approved", proposalVersion: 2, authorization: "private-approval-reference", clientSummary: "Client approved retry changes"}).expect(201);
    const verified = {kind: "verified", approvalVersion: 3, evidence: "private-verified-receipt", clientSummary: "Retry check passed"};
    await record(3, verified).expect(201);
    const observations = (await read()).body.managedReviews;
    assert.equal(observations[0].clientSummary, "Retry check passed");
    assert.doesNotMatch(JSON.stringify(observations), /private-|costCents|sourceSystem|authorization/);

    await prisma.businessContextVersion.create({data: {clientId, version: 2, actorUserId: owner!.id,
      content: JSON.stringify({...cleared(clientId), version: 2, accessReview: "blocked"})}});
    assert.deepEqual((await read()).body.governanceHolds, [{workflowId: initial.id}]);
    assert.match((await api.get(admin).set("x-fixture", "admin").expect(200)).body.governanceHolds[0].reasons.join(" "), /access review blocked/);
    await accept(3).expect(409);
    await api.get(client + "/download").query({workflow: initial.id}).set("x-fixture", "client").expect(409);
    await publish(3).expect(409);
    assert.equal((await read("other")).body.plan, null);
    assert.deepEqual((await read("other")).body.managedReviews, []);

    await save(3, {...asLive, status: "offboarded", playbook: {...asLive.playbook,
      reviews: [...asLive.playbook.reviews, {stage: "offboarding", reviewedOn: "2025-10-10", evidence: "private-offboarding-review"}]},
      offboarding: {reviewedOn: "2025-10-10", exportReference: "private-export", accountOwner: "Client operator",
        revocationEvidence: "private-provider-approval", retentionDecision: "Private recorded retention choice",
        clientSummary: "Account transfer and access review complete"}}).expect(200);
    await publish(4).expect(200);
    const retired = (await read()).body;
    assert.deepEqual(retired.governanceHolds, []);
    assert.equal(JSON.parse(retired.plan.publishedContent).workflows[0].status, "offboarded");
    assert.doesNotMatch(JSON.stringify(retired), /private-export|private-provider|private-offboarding/);
  } finally {
    await prisma.client.deleteMany({where: {id: {in: [clientId, other!.client!.id]}}});
    await prisma.user.deleteMany({where: {id: {in: [owner!.id, other!.id]}}});
    await prisma.$disconnect();
  }
});
