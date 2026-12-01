import { buildOperatingPlan, publishedOperatingPlan } from "../../artifacts/api-server/src/lib/operatingPlan.ts";
import { managedPlaybook } from "../../artifacts/api-server/src/lib/managedPlaybook.ts";
import { workflowSpecifications } from "../../artifacts/api-server/src/lib/workflowSpecifications.ts";
import { kpiRegistry, readinessLevels, readinessRubric } from "../../artifacts/api-server/src/lib/engagementMeasurement.ts";
import { transformationServices } from "../../artifacts/api-server/src/lib/transformationServices.ts";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { chromium } from "playwright";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const front = path.join(root, "artifacts/atg-consulting");
const requireFront = createRequire(path.join(front, "package.json"));
const {build} = createRequire(path.join(root, "artifacts/api-server/package.json"))("esbuild");
const postcss = requireFront("postcss");
const tailwind = requireFront("tailwindcss");
const config = {exports: {}};
vm.runInNewContext(await readFile(path.join(front, "tailwind.config.js"), "utf8"), {module: config, require: requireFront});
config.exports.content = [path.join(front, "src/**/*.{ts,tsx}").replaceAll("\\", "/")];
const css = (await postcss([tailwind(config.exports)])
  .process((await readFile(path.join(front, "src/index.css"), "utf8")).replace(/^@import.*;$/gm, ""), {from: undefined})).css;
const bundle = await build({
  stdin: {
    contents: `
      import React from "react";
      import {createRoot} from "react-dom/client";
      import {Router, Route, Switch} from "wouter";
      import Clients from "./src/pages/admin/clients";
      import Reports from "./src/pages/app/reports";
      import { ProspectSyncPanel } from "./src/components/admin/ProspectSyncPanel";
      import { ProspectFunnel } from "./src/components/admin/ProspectFunnel";
      import OwnerMetrics from "./src/components/admin/OwnerMetrics";
      import OperatingGuide from "./src/components/app/OperatingGuide";
      import HomePage from "./src/pages/home";
      import { TransformationPage } from "./src/pages/transformation";
      createRoot(document.getElementById("root")).render(<Router><Switch>
        <Route path="/admin/clients/:id/:tab?" component={Clients}/>
        <Route path="/admin/prospecting"><ProspectSyncPanel afterSync={async () => {}}/><ProspectFunnel/></Route>
        <Route path="/admin/today" component={OwnerMetrics}/>
        <Route path="/app/operations" component={OperatingGuide}/>
        <Route path="/app/reports" component={Reports}/>
        <Route path="/" component={HomePage}/>
        <Route path="/seo-aeo"><TransformationPage path="/seo-aeo"/></Route>
      </Switch></Router>);
    `,
    resolveDir: front, loader: "tsx",
  },
  plugins: [{name: "fixture-clerk", setup(plugin) {
    plugin.onResolve({filter: /^@clerk\/react$/}, () => ({path: "clerk", namespace: "fixture"}));
    plugin.onResolve({filter: /lib[\\/]clerk$/}, () => ({path: "config", namespace: "fixture"}));
    plugin.onLoad({filter: /.*/, namespace: "fixture"}, ({path: target}) => ({
      contents: target === "config" ? 'export const basePath = "";' :
        'export function useUser(){return {isLoaded:true,isSignedIn:true,user:{id:"fixture-user"}};} export function useClerk(){return {signOut:async()=>{}};}',
    }));
  }}],
  bundle: true, write: false, format: "iife", jsx: "automatic", alias: {"@": path.join(front, "src")},
  define: {"import.meta.env": JSON.stringify({BASE_URL: "/"}), "process.env.NODE_ENV": '"production"'},
});
const html = '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>' +
  css + '</style></head><body><div id="root"></div><script>' + bundle.outputFiles[0].text.replaceAll("</script", "<\\/script") + "</script></body></html>";
const account = {id: "fixture-user", clientId: "client-a", tier: "GUIDED", status: "ACTIVE", email: "fixture@example.invalid"};
const client = {id: "client-a", user: {name: "Fixture client", email: account.email}, tier: "GUIDED", status: "ACTIVE",
  industry: "services", aiLevel: 1, plans: [], intakes: [], workflowItems: [], consultations: [], documents: [], reports: [], workflows: []};
const base = "/api/admin/clients/client-a/engagement-workspace";
const measurement = {registry: kpiRegistry, registryVersion: 1, readinessLevels, readinessRubric,
  services: transformationServices.map(({id, name}) => ({id, name}))};
const sample = {kind: "change", workspace: "intake-a", period: "CO-001", version: 2, status: "published", createdAt: "2026-11-20T15:00:00.000Z",
  content: {reference: "CO-001", title: "Extra training", scope: "Support team onboarding", reason: "New team members",
    timeline: "Week two", acceptance: "Complete the session", includedHours: 2, additionalHourlyCents: 10000, additionalFeeCents: 20000,
    commercialTerms: "Invoice after acceptance"}};

const reportMonth = "2025-10";
const reportFixture = {kind: "value", workspace: "intake-a", period: reportMonth, version: 2,
  status: "published", createdAt: "2025-11-15T16:00:00Z", content: {
    period: reportMonth, summary: "Original October outcomes",
    financialCoverage: {collections: "reviewed-complete", expenses: "partial", benefits: "partial", limitations: "Reviewed accounting subset"}, nextSteps: "Continue monitoring", limitations: "Synthetic sample",
    projectedCapacityHours: null, projectedCashCents: null, actualCostCents: null, realized: [],
    kpis: [{name: "Request processing time", unit: "minutes", owner: "Client", direction: "decrease", baseline: 8,
      projected: 6, observed: 120, observationStart: "2025-10-01", observationEnd: "2025-10-07",
      baselineStart: "2025-09-01", baselineEnd: "2025-09-15", attribution: "medium", dependencies: "Same workload"}],
  }, calculation: {realizedCashCents: null, netCashCents: null, actualRoiPercent: null, observedChanges: [-2]},
  reviewedEvidence: {measurementVersion: 2, finance: {investmentRecords: 0}, incidents: [{reference: "INC-P3",
    version: 2, slaVersion: 3, timing: {elapsedCoveredMinutes: 90, asOf: "2025-11-01T06:00:00.000Z",
      responseStatus: "open", restorationStatus: "open"}}], observations: [{version: 2, label: "Requests",
    kpiId: "processing-time", workstreamId: "requests", baseline: 8, observed: 6, target: 5,
    baselineVariance: -2, targetVariance: 1, forecastVariance: 0, basis: "per-unit"}]}};
const revisedReport = {...reportFixture, version: 4, content: {...reportFixture.content, summary: "Amended October outcomes"}};
const demosOnly = process.argv.includes("--public-demos");
const reportOnly = process.argv.includes("--report-history");
const evidenceDir = process.env.ATG_REPORT_EVIDENCE;
if (evidenceDir) await mkdir(evidenceDir, {recursive: true});
const clientReport = "/api/client/engagement-workspace/intake-a/value/" + reportMonth;
const adminReport = base + "/intake-a/value";
const crmOnly = process.argv.includes("--crm-review");
const ownerOnly = process.argv.includes("--owner-period");
const managedOnly = process.argv.includes("--managed-workflow");
const guidance = {mode: "guided", specification: {id: "route-service-estimates", version: 1},
  reviews: [{stage: "testing", reviewedOn: "2025-10-06", evidence: "private-managed-stage"}]};
const guided = managedPlaybook("workflow-engineering", guidance);
const dfy = managedPlaybook("workflow-engineering", {...guidance, mode: "dfy"});
const baseGuide = buildOperatingPlan(null);
const workflowId = baseGuide.workflows[0].id;
const operatingGuide = {...baseGuide, workflows: [{...baseGuide.workflows[0], serviceId: "workflow-engineering",
  name: "Estimate queue", status: "tested", evidence: "private-managed-workflow", checkedAt: "2025-10-06", playbook: guidance}]};
const adminOps = "/api/admin/clients/client-a/operations";
const operatingRecord = {id: "fixture-guide", version: 2, publishedVersion: 2, publishedAt: "2025-10-06T16:00:00Z",
  acceptedVersion: null, content: JSON.stringify(operatingGuide), publishedContent: JSON.stringify(publishedOperatingPlan(operatingGuide)),
  internalNotes: "private-managed-note", events: []};
const browser = await chromium.launch({headless: true, ...(process.env.ATG_CHROMIUM_EXECUTABLE
  ? {executablePath: process.env.ATG_CHROMIUM_EXECUTABLE, args: ["--no-sandbox", "--disable-dev-shm-usage"]}
  : process.platform === "win32" ? {channel: "msedge"} : {})});
try {
  for (const viewport of [{width: 390, height: 844}, {width: 768, height: 950}, {width: 1440, height: 1000}]) {
    const page = await browser.newPage({viewport, reducedMotion: "reduce"});
    const errors = [];
    let draft;
    let readinessDraft;
    let accepted = false;
    let clientView = false;
    page.on("pageerror", error => errors.push(error.message));
    await page.route("**/*", route => {
      const url = new URL(route.request().url());
      const json = body => route.fulfill({json: body});
      const method = route.request().method();
      if (url.origin !== "https://fixture.example.invalid") return route.abort();
      if (!url.pathname.startsWith("/api/")) return route.fulfill({contentType: "text/html", body: html});
      if (url.pathname === "/api/account" || url.pathname === "/api/client/me") return json({...account, role: clientView ? "CLIENT" : "ADMIN", isAdmin: !clientView});
      if (url.pathname === "/api/admin/clients/client-a") return json(client);
      if (url.pathname === "/api/admin/clients/client-a/prep") return json({});
      if (url.pathname === "/api/admin/prospecting/sync") {
        if (method === "POST") {
          assert.deepEqual(route.request().postDataJSON(), {domain: "fixture.example", expectedDigest: "reviewed", resolution: "canonical", confirmed: true});
          return json({canonicalId: "prospect-001"});
        }
        const resolution = url.searchParams.get("resolution");
        return json({domain: "fixture.example", canonicalId: "prospect-001", current: {businessName: "Canonical", industry: "Services"},
          sheet: {businessName: "Sheet", industry: "Services"}, digest: "reviewed", resolution, blocked: false,
          plan: {desired: {businessName: "Canonical", industry: "Services"}, conflicts: resolution ? [] : ["businessName"], toSheet: true}});
      }
      if (url.pathname === "/api/admin/prospecting/funnel") return json({period: "2025-10", cohortSize: 1, limited: false,
        totals: {qualified: 1}, rows: [{id: "prospect-001", businessName: "Canonical", stages: ["qualified"], netCashCents: 100000}]});
      if (url.pathname === "/api/admin/owner-metrics") {
        assert.equal(url.searchParams.get("period"), "2025-10");
        const row = {workspace: "intake-a", clientId: "client-a", netCashCents: 100000, actualCostCents: 25000,
          contributionCents: 75000, marginPercent: 75, plannedCostCents: 20000, recordedHours: 5, plannedHours: 4,
          invoiceCents: 100000, openManualInvoiceCents: 0, refundsCents: 0, matchedRecords: 1, conflictingRecords: 0,
          sources: {ledger: [{title: "Actual implementation", reference: "COST-P3", revision: 2, sourceRecord: "period-private", amountCents: 25000}], provider: []}};
        return json({asOf: "2025-10-30T20:00:00Z", completeProposalCoverage: true, pipeline: {}, funnel: {},
          proposals: {indicativeDraftCents: 0, offeredCents: 0, contractedCents: 100000}, delivery: {},
          calendar: [{id: "meeting", title: "Period consultation", scheduledAt: "2025-10-22T18:00:00Z", durationMin: 60, status: "SCHEDULED"}],
          retention: {retained: 1, exited: 0, pending: 0, renewalRate: 1},
          periodFinance: {period: "2025-10", rows: [row], unlinkedProviderRecords: 0,
            benchmark: {sampleSize: 1, averageHours: null, averageCostCents: null}, totals: {
              quotedCents: null, contractedCents: 100000, recurringFeeCents: null, plannedHours: 4, recordedHours: 5,
              invoiceCents: 100000, openManualInvoiceCents: 0, receivedCents: 100000, refundsCents: 0, netCashCents: 100000,
              actualCostCents: 25000, contributionCents: 75000, undatedRefundCents: 0}}});
      }
      if (url.pathname === adminOps + "/playbooks") return json({playbooks: [{id: "route-service-estimates",
        serviceId: "workflow-engineering", title: guided.title, guided, dfy}]});
      if (url.pathname === adminOps) return json({plan: operatingRecord, governanceHolds: [], managedReviews: [{
        workflowId, version: 1, reviewedOn: "2025-10-06T16:30:00Z", content: {kind: "telemetry", occurredAt: "2025-10-06T16:00:00Z",
          status: "failed", sourceSystem: "Fixture queue", sourceRecord: "private-managed-record", costCents: 250, evidence: "private-managed-proof",
          clientSummary: "A queue retry needs review"},
      }]});
      if (url.pathname === "/api/client/operations") return json({
        plan: {...operatingRecord, content: undefined, internalNotes: undefined},
        governanceHolds: [{workflowId}], playbooks: [{workflowId, guide: guided}],
        managedReviews: [{workflowId, version: 1, reviewedOn: "2025-10-06T16:30:00Z", status: "failed", clientSummary: "A queue retry needs review"}],
      });
      if (url.pathname === base) return json({workflowSpecifications, intakes: [{id: "intake-a", status: "reviewed", createdAt: "2026-11-20T15:00:00.000Z", engagementId: null}]});
      if ([base + "/unlinked", base + "/intake-a"].includes(url.pathname)) return json({records: [draft, readinessDraft, ...(url.pathname.endsWith("/intake-a") ? [revisedReport] : [])].filter(Boolean), source: null, measurement, contextVersion: 2,
        actualDelivery: url.pathname.endsWith("/intake-a") ? [{period: reportMonth, collectedCents: 100000, costCents: 25000,
          contributionCents: 75000, marginPercent: 75, sources: [{reference: "COST-P3", title: "Fixture internal delivery cost",
            sourceSystem: "Operator ledger", sourceRecord: "cost-private-a", grossCents: 25000, delivery: {hours: 5}}]}] : [],
      });
      if (url.pathname === base + "/unlinked/readiness" && method === "PUT") {
        const data = route.request().postDataJSON();
        assert.equal(data.content.scores.infrastructure.score, 2);
        assert.equal(data.content.scores.data.score, null);
        readinessDraft = {kind: "readiness", workspace: "unlinked", version: 1, status: "draft", period: data.content.period,
          content: data.content, calculation: {score: null, coverage: 1, total: 6}};
        return json(readinessDraft);
      }
      if (url.pathname === base + "/unlinked/readiness/publish" && method === "POST") {
        assert.equal(route.request().postDataJSON().expectedVersion, 1);
        readinessDraft = {...readinessDraft, status: "published", version: 2};
        return json(readinessDraft);
      }
      if (url.pathname === base + "/unlinked/estimate" && method === "PUT") {
        const data = route.request().postDataJSON();
        assert.deepEqual(data.content.input.workstreams[0].specification, {id: "route-service-estimates", version: 1});
        assert.equal(data.content.input.additionalHourlyCents, 10000);
        const empty = {feeCents: 0, costCents: 0, includedHours: 0, contributionCents: 0, marginPercent: null, effectiveHourlyCents: null};
        draft = {kind: "estimate", version: 1, status: "draft", period: "", content: data.content,
          calculation: {setup: empty, monthly: empty, term: empty, firstYear: empty, rows: []}};
        return json(draft);
      }
      if (url.pathname === "/api/admin/clients/client-a/discovery/intake-a/billing") return json({accepted: false, liveEnabled: false, installments: []});
      if (url.pathname === "/api/admin/clients/client-a/discovery/intake-a/delivery") return json({consultations:[{id:"meeting-a",title:"Implementation review"}],milestones:[{
        sequence:1,title:"Dispatch pilot",deliverable:"Owner-reviewed queue",assignment:null,
        estimateWorkstream:{workstreamId:"1419c582-281b-4fea-a43e-15238874bb90",label:"Dispatch",estimateVersion:3,
          specification:{id:"route-service-estimates",version:1}}}]});
      if (url.pathname === "/api/admin/clients/client-a/seo/connections") return json({enabled: false, connections: []});
      if (url.pathname === "/api/portal/status") return json({hasClient: true, hasIntake: true, tier: "GUIDED", clientId: "client-a", personalizedSlugs: []});
      if (["/api/client/reports", "/api/workbench/messages"].includes(url.pathname)) return json([]);
      if (url.pathname === "/api/client/seo/connections") return json({enabled: false, connections: []});
      if (url.pathname === adminReport + "/history" && url.searchParams.get("period") === reportMonth) {
        return json({records: [revisedReport, {...reportFixture, reviewedEvidence: {...reportFixture.reviewedEvidence,
          sources: {finance: [{reference: "PAY-P3", version: 4}], provider: []}}}], nextBefore: null});
      }
      if (url.pathname === clientReport) return json({revisions: [4, 2], nextBefore: null});
      if (url.pathname === clientReport + "/2") return json(reportFixture);
      if (url.pathname === "/api/client/engagement-workspace") return json({records: [sample, readinessDraft, revisedReport].filter(Boolean), readinessBaselines: readinessDraft ? [readinessDraft] : []});
      if (url.pathname === "/api/client/engagement-workspace/change/accept" && method === "POST") {
        assert.deepEqual(route.request().postDataJSON(), {workspace: "intake-a", reference: "CO-001", expectedVersion: 2, authorized: true});
        accepted = true;
        return json({...sample, status: "accepted", version: 3});
      }
      if (url.pathname === "/api/admin/impersonate/status") return json({active: false});
      return json({});
    });
    const noOverflow = async () => assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true,
      "Horizontal overflow at " + viewport.width);
    const viewAdminHistory = async () => {
      await page.goto("https://fixture.example.invalid/admin/clients/client-a/engagement");
      await page.getByLabel("Client engagement").selectOption("intake-a");
      await page.getByRole("button", {name: "Financial evidence", exact: true}).click();
      await page.getByText(/2025-10 · \$1,000.00 net collections/).click();
      await page.getByText("COST-P3 · Fixture internal delivery cost").waitFor();
      await page.getByText(/Margin 75.0%/).waitFor();
      await noOverflow();
      if (evidenceDir) await page.screenshot({path: path.join(evidenceDir, "admin-private-cost-" + viewport.width + ".png")});
      await page.getByRole("button", {name: "Monthly ROI", exact: true}).click();
      await page.getByLabel("Report month", {exact: true}).fill(reportMonth);
      await page.getByRole("button", {name: "Load revision history"}).click();
      await page.getByText("View published report revision 2", {exact: true}).click();
      await page.getByText("Original October outcomes").waitFor();
      await page.getByText("PAY-P3 · revision 4").waitFor();
      assert.equal(await page.getByRole("link", {name: "Open print-ready report"}).getAttribute("href"),
        adminReport + "/" + reportMonth + "/2/print");
      await noOverflow();
      await page.getByText("Original October outcomes").scrollIntoViewIfNeeded();
      if (evidenceDir) await page.screenshot({path: path.join(evidenceDir, "admin-original-report-" + viewport.width + ".png")});
    };
    const viewClientHistory = async () => {
      await page.getByText("Monthly value report · " + reportMonth, {exact: true}).click();
      await page.getByText("Amended October outcomes").waitFor();
      await page.getByRole("button", {name: "View published revisions"}).click();
      await page.getByLabel("Report revision", {exact: true}).selectOption("2");
      await page.getByText("Original October outcomes").waitFor();
      await page.getByText("6 projected · 6 observed").waitFor();
      await page.getByText(/90 covered minutes as of/).waitFor();
      assert.equal(await page.getByText("PAY-P3 · revision 4").count(), 0);
      assert.equal(await page.getByText("Fixture internal delivery cost").count(), 0);
      await page.getByText("Reviewed accounting subset", {exact: true}).waitFor();
      assert.equal(await page.getByRole("link", {name: "Open print-ready report"}).getAttribute("href"), clientReport + "/2/print");
      await noOverflow();
      await page.getByText("6 projected · 6 observed").scrollIntoViewIfNeeded();
      if (evidenceDir) await page.screenshot({path: path.join(evidenceDir, "client-original-report-" + viewport.width + ".png")});
    };
    const viewManagedWorkflow = async () => {
      await page.goto("https://fixture.example.invalid/admin/clients/client-a/operations");
      const model = page.getByLabel("Implementation delivery model");
      await model.selectOption("dfy");
      const kickoff = page.locator("summary").filter({hasText: /^kickoff/});
      await kickoff.click();
      await kickoff.locator("..").getByText("ATG operator with client approval", {exact: true}).waitFor();
      await page.getByText("Managed workflow health and remediation", {exact: true}).click();
      await page.getByText(/Fixture queue · private-managed-record/).waitFor();
      await noOverflow();
      if (evidenceDir) await page.screenshot({path: path.join(evidenceDir, "operator-managed-" + viewport.width + ".png")});
      await page.goto("https://fixture.example.invalid/admin/clients/client-a/engagement");
      await page.getByRole("button", {name: "Fractional AI leadership", exact: true}).click();
      await page.getByRole("button", {name: "Add a strategic review"}).click();
      await page.getByRole("button", {name: "Add outcome objective"}).click();
      await page.getByLabel("Objective title").fill("Queue governance");
      await page.getByRole("button", {name: "Add reviewed time"}).click();
      await page.getByLabel("Minutes worked").fill("60");
      await noOverflow();
      clientView = true;
      await page.goto("https://fixture.example.invalid/app/operations");
      await page.getByText("Authorization review required", {exact: true}).waitFor();
      await page.getByRole("checkbox", {name: /I reviewed this guide/}).check();
      assert.equal(await page.getByRole("button", {name: "Confirm reviewed version"}).isDisabled(), true);
      await page.getByText("Managed workflow health and remediation", {exact: true}).click();
      await page.getByText(/A queue retry needs review/).waitFor();
      assert.equal(await page.getByText(/private-managed-/).count(), 0);
      await noOverflow();
      if (evidenceDir) await page.screenshot({path: path.join(evidenceDir, "client-managed-hold-" + viewport.width + ".png")});
    };
    const viewOwnerPeriod = async () => {
      await page.goto("https://fixture.example.invalid/admin/today");
      await page.getByLabel("Reporting month (UTC)").fill("2025-10");
      await page.getByRole("button", {name: "Load operations metrics"}).click();
      await page.getByRole("heading", {name: "Period economics · 2025-10"}).waitFor();
      await page.getByText("Engagement intake-a · Net collections $1,000.00", {exact: true}).click();
      await page.getByText(/COST-P3 v2 · period-private/).waitFor();
      await page.getByText(/Margin 75.0%/).waitFor();
      await page.getByText("Consultation calendar", {exact: true}).click();
      await page.getByText(/Period consultation/).waitFor();
      await page.getByLabel("Available founder hours").fill("4");
      await page.getByLabel("Additional planned implementation hours").fill("0");
      await page.getByLabel("Incident reserve hours").fill("1");
      await page.getByText("Scenario exceeds capacity by 2.0 hours.").waitFor();
      await noOverflow();
      if (evidenceDir) await page.screenshot({path: path.join(evidenceDir, "owner-economics-" + viewport.width + ".png")});
    };
    const viewCrm = async () => {
      await page.goto("https://fixture.example.invalid/admin/prospecting");
      await page.getByLabel("Official business domain").fill("fixture.example");
      await page.getByRole("button", {name: "Preview changes"}).click();
      await page.getByText("Conflicting fields: businessName.").waitFor();
      await page.getByRole("button", {name: "Use canonical values"}).click();
      await page.getByRole("button", {name: "Apply reviewed sync"}).click();
      await page.getByText("Reconciled canonical prospect prospect-001").waitFor();
      await page.getByLabel("Activity month").fill("2025-10");
      await page.getByRole("button", {name: "Load acquisition activity"}).click();
      await page.getByText("Prospect activity sources").click();
      await page.getByText(/Reconciled net/).waitFor();
      await noOverflow();
      if (evidenceDir) await page.screenshot({path: path.join(evidenceDir, "crm-review-" + viewport.width + ".png")});
    };
    if (crmOnly) {
      await viewCrm();
      assert.deepEqual(errors, []);
      console.log("CRM review passed at " + viewport.width + "px");
      await page.close();
      continue;
    }
    const viewPublicDemos = async () => {
      await page.goto("https://fixture.example.invalid/");
      assert.equal(await page.getByRole("link", {name: "Browse all practical guides"}).getAttribute("href"), "/guides");
      assert.equal(await page.getByRole("link", {name: "Explore the founder portfolio"}).getAttribute("href"), "/portfolio");
      await page.getByText(/Transparent, negotiated project quote/).waitFor();
      const faq = page.getByRole("button", {name: "Can you help individuals and households?"});
      await faq.click();
      assert.equal(await faq.getAttribute("aria-expanded"), "true");
      await page.getByText(/The assessment can begin with a personal goal/).waitFor();
      await page.getByRole("button", {name: "After", exact: true}).click();
      await page.getByRole("button", {name: "Approve sample follow-up"}).click();
      await page.getByText("Sample follow-up approved for the queue.").waitFor();
      await page.getByLabel("Sample request").selectOption("urgent");
      await page.getByText("Route to the staffed phone line.").waitFor();
      await noOverflow();
      if (evidenceDir) await page.screenshot({path: path.join(evidenceDir, "workflow-demo-" + viewport.width + ".png"), fullPage: false});
      await page.goto("https://fixture.example.invalid/seo-aeo");
      await page.getByRole("heading", {name: "SEO and answer engine optimization", exact: true}).waitFor();
      await page.getByText("120 Google Search clicks", {exact: true}).waitFor();
      const updated = page.getByRole("button", {name: "Updated service pages"});
      await updated.focus();
      await page.keyboard.press("Enter");
      assert.equal(await updated.getAttribute("aria-pressed"), "true");
      await page.getByText("154 Google Search clicks", {exact: true}).waitFor();
      await page.getByText("111 sessions · 8 tracked inquiry events", {exact: true}).waitFor();
      await page.getByText("2 mentions across five reviewed prompts", {exact: true}).waitFor();
      await page.getByRole("checkbox", {name: /Compare the same page scope/}).uncheck();
      assert.match(await page.getByRole("status").innerText(), /Review the tracking or scope change/);
      await noOverflow();
      assert.deepEqual(errors, []);
      if (evidenceDir) await page.screenshot({path: path.join(evidenceDir, "search-demo-" + viewport.width + ".png"), fullPage: true});
    };
    if (demosOnly) {
      await viewPublicDemos();
      await page.close();
      continue;
    }
    if (ownerOnly) {
      await viewOwnerPeriod();
      assert.deepEqual(errors, []);
      console.log("Owner period passed at " + viewport.width + "px");
      await page.close();
      continue;
    }
    if (managedOnly) {
      await viewManagedWorkflow();
      assert.deepEqual(errors, []);
      console.log("Managed and advisory flows passed at " + viewport.width + "px");
      await page.close();
      continue;
    }
    if (reportOnly) {
      await viewAdminHistory();
      clientView = true;
      await page.goto("https://fixture.example.invalid/app/reports");
      await viewClientHistory();
      assert.deepEqual(errors, []);
      console.log("Published report history passed at " + viewport.width + "px");
      await page.close();
      continue;
    }
    await page.goto("https://fixture.example.invalid/admin/clients/client-a/engagement");
    await page.getByText("Workflow implementation specifications", {exact: true}).click();
    await page.getByLabel("Specification service").selectOption("voice-ai");
    await page.getByLabel("Readiness prerequisite").selectOption("Inbound pilot only");
    await page.getByLabel("Implementation difficulty").selectOption("M");
    await page.getByLabel("Industry", {exact: true}).selectOption("Home services with named dispatcher or answering owner");
    await page.getByLabel("Search specification, industry or sizing").fill("observe-inbound-routing-pilot");
    await page.getByText("1 of " + workflowSpecifications.length + " specifications", {exact: true}).waitFor();
    await page.locator("summary").filter({hasText: "Review an authorized inbound routing pilot"}).click();
    await page.getByText("Synthetic calls route correctly", {exact: false}).waitFor();
    await noOverflow();
    await page.getByText("Workflow implementation specifications", {exact: true}).click();
    await page.getByLabel("Engagement name").fill("Fixture estimate");
    await page.getByLabel("ATG internal hourly cost (USD)").fill("35");
    await page.getByLabel("Service", {exact: true}).selectOption("workflow-engineering");
    await page.getByLabel("Workflow specification", {exact: true}).selectOption("route-service-estimates");
    await page.getByLabel("Workstream name").fill("Workflow setup");
    await page.getByRole("button", {name: "Save draft revision"}).click();
    await page.getByText("Draft revision saved.").waitFor();
    await noOverflow();
    await page.getByRole("button", {name: "Readiness", exact: true}).click();
    await page.getByLabel("Digital infrastructure score").selectOption("2");
    await page.getByLabel("Digital infrastructure evidence").fill("Synthetic access inventory");
    await page.getByLabel("Client-visible assessment summary").fill("Fixture findings");
    await page.getByRole("button", {name: "Save draft revision"}).click();
    await page.getByRole("button", {name: "Publish reviewed copy to client"}).click();
    await page.getByText("Published to the client portal.").waitFor();
    await noOverflow();
    await page.getByRole("button", {name: "Opportunities", exact: true}).click();
    await page.getByLabel("Opportunity service").selectOption("workflow-engineering");
    await page.getByLabel("Workflow specification", {exact: true}).selectOption("route-service-estimates");
    await page.getByLabel("Opportunity service").selectOption("ai-readiness");
    assert.equal(await page.getByLabel("Workflow specification", {exact: true}).inputValue(), "");
    await page.getByLabel("Evidence confidence (10%) score").waitFor();
    await page.getByRole("button", {name: "Value Measurement Plan", exact: true}).click();
    await page.getByRole("button", {name: "Add KPI", exact: true}).click();
    await page.getByLabel("KPI definition").selectOption("processing-time");
    await page.getByRole("button", {name: "Add forecast assumptions"}).click();
    await page.getByLabel("Client loaded hourly employee cost (USD)").fill("40");
    await noOverflow();
    await page.getByRole("button", {name: "Financial evidence", exact: true}).click();
    await page.getByLabel("Stable source record ID").fill("ledger-entry-1");
    await page.getByRole("button", {name: "SLA performance", exact: true}).click();
    await page.getByLabel("Initial response at").waitFor();
    await page.getByRole("button", {name: "SLA", exact: true}).click();
    await page.getByLabel("Additional-work hourly rate (USD)").waitFor();
    await page.getByLabel("P1 Initial response").waitFor();
    await noOverflow();
    await page.getByRole("button", {name: "Monthly ROI", exact: true}).click();
    await page.getByLabel("Attribution confidence").waitFor();
    await noOverflow();
    await page.getByRole("button", {name: "Fractional AI leadership", exact: true}).click();
    await page.getByRole("button", {name: "Add milestone", exact: true}).click();
    await page.getByLabel("Milestone owner").waitFor();
    await noOverflow();
    await page.getByRole("button", {name: "SEO and AEO", exact: true}).click();
    await page.getByText("Google sync is disabled. Use authorized exports for this report.").waitFor();
    await page.getByRole("button", {name: "Add answer engine sample"}).click();
    await page.getByLabel("Observation date").waitFor();
    await noOverflow();
    await page.getByLabel("Client engagement").selectOption("intake-a");
    assert.equal(await page.getByRole("link", {name: "Open linked discovery"}).getAttribute("href"), "/admin/discovery?intake=intake-a");
    await page.getByRole("heading", {name: "Proposal installments"}).waitFor();
    await page.getByText("Dispatch pilot",{exact:true}).click();
    await page.getByText("Accepted estimate v3 · Dispatch",{exact:true}).waitFor();
    assert.equal(await page.getByLabel("Delivery workflow specification").inputValue(),"route-service-estimates");
    await page.getByLabel("Verification stage").selectOption("validated-template");
    await page.getByLabel("Private verification evidence").fill("Synthetic dispatch acceptance record");
    await noOverflow();
    await viewAdminHistory();
    clientView = true;
    await page.goto("https://fixture.example.invalid/app/reports");
    await viewClientHistory();
    await page.getByText("Readiness baseline and comparison").waitFor();
    await page.getByText("CO-001 · Extra training · Review", {exact: true}).click({timeout: 6000}).catch(async error => {
      throw new Error("Client reports fixture failed at " + page.url() + "\n" + (await page.locator("body").innerText()).slice(0, 1000) + "\n" + errors.join("\n"), {cause: error});
    });
    await page.getByText("Support team onboarding").waitFor();
    await page.getByRole("checkbox", {name: /I am authorized/}).check();
    await page.getByRole("button", {name: "Accept this change order"}).click();
    await page.getByText("CO-001 · Extra training · Accepted", {exact: true}).waitFor();
    await noOverflow();
    assert.equal(accepted, true);
    clientView = false;
    await viewManagedWorkflow();
    await viewOwnerPeriod();
    await viewCrm();
    assert.deepEqual(errors, []);
    await viewPublicDemos();
    await page.close();
  }
  console.log(demosOnly ? "PASS: prospecting and inbound search examples at 390px, 768px and 1440px." : crmOnly ? "PASS: prospect reconciliation and funnel at 390px, 768px and 1440px." : ownerOnly ? "PASS: owner period economics and capacity at 390px, 768px and 1440px." : managedOnly ? "PASS: managed and advisory workflows at 390px, 768px and 1440px. All HTTP requests used fixtures." : reportOnly ? "PASS: admin and client published report history at 390px, 768px and 1440px. All HTTP requests used fixtures." :
  "PASS: admin readiness, opportunity, measurement, finance, pricing, SLA, ROI, advisory and SEO UI, and client report history, readiness and change-order acceptance and public demo interaction at 390px, 768px and 1440px. All HTTP requests used fixtures.");
} finally {await browser.close();}
