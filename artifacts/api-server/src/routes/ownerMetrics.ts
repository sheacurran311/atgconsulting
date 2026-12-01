import { Router, type RequestHandler } from "express";
import { prisma } from "../lib/db";
import { withUser, requireAdmin, type AuthedRequest } from "../lib/auth";
import { cents, savedQuote } from "../lib/customQuote";
import { AdvisoryInput, SavedEstimate, priceEngagement } from "../lib/engagementWorkspace";
import { contractBindingFor } from "../lib/engagementContract";
import { advisoryUtilization } from "../lib/advisoryReview";
import { ownerMonth, ownerPeriod } from "../lib/ownerPeriod";
import { assessmentMonth } from "../lib/engagementMeasurement";

const maximumProposals = 250;
export function createOwnerMetricsRouter(auth: RequestHandler = withUser) {
const router = Router();
router.get("/admin/owner-metrics", auth, requireAdmin, async (req, res) => {
  res.set("Cache-Control", "private, no-store");
  if ((req as AuthedRequest).atgUser?.isImpersonating) {res.sendStatus(403); return;}
  const now = new Date();
  const period = assessmentMonth.safeParse(req.query.period ?? ownerMonth(now));
  if (!period.success) {res.status(422).json({error: "Choose a valid reporting month."}); return;}
  const periodStart = new Date(period.data + "-01T00:00:00Z");
  const periodEnd = new Date(periodStart);
  periodEnd.setUTCMonth(periodEnd.getUTCMonth() + 1);
  const thirtyDays = new Date(now.getTime() + 30 * 86400_000);
  const [pipeline, proposals, installments, stats, activeClients, finance, calendar] = await Promise.all([
    prisma.atgProspect.groupBy({by: ["status"], _count: {_all: true}}),
    prisma.discoveryProposal.findMany({orderBy: [{createdAt: "desc"}, {id: "asc"}], take: maximumProposals + 1,
      select: {id: true, discoveryIntakeId: true, investment: true, status: true, createdAt: true, approvedAt: true, acceptedAt: true}}),
    prisma.quoteInstallment.findMany({where: {liveMode: true, OR: [{paidAt: null}, {paidAt: {lt: periodEnd}}]}, include: {refundEvents: true}}),
    Promise.all([
      prisma.discoveryIntake.count({where: {consentGiven: true}}),
      prisma.fitCallOutcome.count({where: {status: "completed"}}),
      prisma.consultation.count({where: {status: "SCHEDULED", scheduledAt: {gte: now, lt: thirtyDays}}}),
      prisma.consultation.count({where: {status: "COMPLETED"}}),
      prisma.actionItem.count({where: {sourceMilestoneKey: {not: null}, done: false}}),
      prisma.actionItem.count({where: {sourceMilestoneKey: {not: null}, dueAt: {lt: now}, done: false}}),
      prisma.atgProspectSuppression.count(),
    ]),
    prisma.client.findMany({where: {status: "ACTIVE"}, select: {id: true}}),
    prisma.engagementRevision.findMany({where: {kind: "financial", status: "published"}, orderBy: {version: "desc"},
      distinct: ["clientId", "workspace", "period"], select: {clientId: true, workspace: true, version: true, content: true}}),
    prisma.consultation.findMany({where: {scheduledAt: {gte: periodStart, lt: periodEnd}, status: {in: ["SCHEDULED", "COMPLETED"]}},
      orderBy: {scheduledAt: "asc"}, select: {id: true, clientId: true, title: true, scheduledAt: true, status: true, durationMin: true}}),
  ]);
  const advisoryRevisions = await prisma.engagementRevision.findMany({
    where: {kind: "advisory", status: "published", period: {lte: period.data}}, orderBy: [{period: "desc"}, {version: "desc"}],
    distinct: ["clientId", "workspace"], take: 101, include: {client: {select: {company: true}}},
  });
  const advisoryPortfolio = advisoryRevisions.slice(0, 100).map(row => {
    const input = AdvisoryInput.parse(JSON.parse(row.content));
    return {clientId: row.clientId, workspace: row.workspace, company: row.client.company, title: input.title,
      version: row.version, period: row.period, utilization: advisoryUtilization(input.review, input.includedHours, input.hoursUsed),
      outcomes: input.review?.objectives.length ?? null, atRisk: input.review?.objectives.filter(item => item.status === "at-risk").length ?? null,
      renewal: input.review?.renewal ?? null};
  });
  const [completedIntakes, completedFitCalls, upcomingConsultations, heldConsultations, openMilestones, overdueMilestones, suppressedIdentities] = stats;
  const accepted = proposals.filter(row => row.acceptedAt);
  const draft = proposals.filter(row => row.status === "draft");
  const approved = proposals.filter(row => row.approvedAt && !row.acceptedAt);
  const quoteTotal = (rows: typeof proposals) => rows.reduce((sum, row) =>
    sum + (savedQuote(row.investment)?.workstreams.reduce((total, stream) => total + cents(stream.amount), 0) ?? 0), 0);
  const active = new Set(activeClients.map(row => row.id));
  const estimates = [];
  const pricingByProposal = new Map<string, ReturnType<typeof priceEngagement>>();
  const supported = new Set<string>();
  const intakes = await prisma.discoveryIntake.findMany({where: {id: {in: proposals.map(row => row.discoveryIntakeId)}}, select: {id: true, clientId: true}});
  const clientByIntake = new Map(intakes.map(row => [row.id, row.clientId]));
  for (const proposal of accepted) {
    const clientId = clientByIntake.get(proposal.discoveryIntakeId);
    if (!clientId) continue;
    const scope = {clientId, workspace: proposal.discoveryIntakeId};
    if (active.has(clientId)) supported.add(proposal.id);
    const binding = await contractBindingFor(prisma, scope, proposal.id);
    if (!binding?.estimateVersion) continue;
    const row = await prisma.engagementRevision.findFirst({
      where: {...scope, kind: "estimate", version: binding.estimateVersion, period: ""}, select: {content: true},
    });
    if (!row) continue;
    const estimate = SavedEstimate.parse(JSON.parse(row.content));
    const pricing = priceEngagement(estimate.input);
    pricingByProposal.set(proposal.id, pricing);
    if (active.has(clientId)) estimates.push({pricing,
      monthlyAdvisory: estimate.input.workstreams.reduce((sum, line) => sum + line.advisory * line.quantity, 0)});
  }
  const periodFinance = ownerPeriod(period.data, proposals, clientByIntake, finance, installments, pricingByProposal);
  const renewals = advisoryPortfolio.filter(row => row.renewal?.reviewOn.startsWith(period.data));
  const retained = renewals.filter(row => row.renewal?.status === "renewed").length;
  const exited = renewals.filter(row => ["ended", "handoff"].includes(row.renewal?.status ?? "")).length;
  const openStatuses = Object.fromEntries(pipeline.map(row => [row.status, row._count._all]));
  const recurring = estimates.filter(row => row.pricing.termMonths > 0);
  res.json({
    advisoryPortfolio, completeAdvisoryCoverage: advisoryRevisions.length <= 100,
    asOf: now.toISOString(), completeProposalCoverage: proposals.length <= maximumProposals,
    pipeline: openStatuses, funnel: {completedIntakes, completedFitCalls, upcomingConsultations, heldConsultations, suppressedIdentities},
    proposals: {draft: draft.length, approvedAwaitingAcceptance: approved.length, accepted: accepted.length,
      indicativeDraftCents: quoteTotal(draft), offeredCents: quoteTotal(approved), contractedCents: quoteTotal(accepted)},
    periodFinance, calendar, retention: {retained, exited, pending: renewals.length - retained - exited,
      renewalRate: retained + exited ? retained / (retained + exited) : null, sources: renewals},
    delivery: {openMilestones, overdueMilestones, activeClients: active.size, acceptedActive: supported.size,
      modeledAcceptedActive: estimates.length, estimatedSetupHours: estimates.reduce((sum, row) => sum + row.pricing.setup.includedHours, 0),
      estimatedRecurringHours: recurring.reduce((sum, row) => sum + row.pricing.monthly.includedHours, 0),
      includedAdvisoryHours: recurring.reduce((sum, row) => sum + row.monthlyAdvisory, 0),
      modeledRecurringFeeCents: recurring.reduce((sum, row) => sum + row.pricing.monthly.feeCents, 0),
      modeledRecurringContributionCents: recurring.reduce((sum, row) => sum + row.pricing.monthly.contributionCents, 0)},
  });
});

return router;
}
export default createOwnerMetricsRouter();
