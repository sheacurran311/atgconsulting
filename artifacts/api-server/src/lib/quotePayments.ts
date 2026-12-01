import Stripe from "stripe";
import { prisma } from "./db";

export type QuotePaymentMode = "test" | "live";

export function testPaymentsEnabled() {
  return process.env.ATG_LIVE_QUOTE_PAYMENTS !== "true" && process.env.ATG_TEST_QUOTE_PAYMENTS === "true" && !!process.env.ATG_QUOTE_STRIPE_TEST_KEY?.startsWith("sk_test_");
}
export function livePaymentsEnabled() {
  return process.env.ATG_LIVE_QUOTE_PAYMENTS === "true" && /^(sk|rk)_live_/.test(process.env.ATG_QUOTE_STRIPE_LIVE_KEY ?? "") &&
    !!process.env.ATG_QUOTE_STRIPE_LIVE_WEBHOOK_SECRET?.startsWith("whsec_");
}
export function quoteStripe(mode: QuotePaymentMode) {
  if (mode === "test" ? !testPaymentsEnabled() : !livePaymentsEnabled()) throw new Error("Quote payments are disabled.");
  return new Stripe(mode === "test" ? process.env.ATG_QUOTE_STRIPE_TEST_KEY! : process.env.ATG_QUOTE_STRIPE_LIVE_KEY!);
}

export function paymentKind(mode: QuotePaymentMode) {
  return mode === "test" ? "atg_test_quote" : "atg_live_quote";
}

function providerDate(seconds: number | undefined) {
  return Number.isSafeInteger(seconds) && seconds! > 0 && seconds! < 253402300800
    ? new Date(seconds! * 1000) : null;
}

export async function reconcileQuoteSession(session: Stripe.Checkout.Session, mode: QuotePaymentMode, created?: number) {
  const liveMode = mode === "live";
  if (session.livemode !== liveMode || session.metadata?.kind !== paymentKind(mode) || session.payment_status !== "paid") return false;
  const entry = await prisma.quoteInstallment.findUnique({where: {id: session.metadata.entryId ?? ""}});
  if (!entry || entry.liveMode !== liveMode || (liveMode && !entry.authorizedAt) || session.mode !== "payment" ||
      session.currency !== "usd" || session.amount_total !== entry.amountCents || session.client_reference_id !== entry.clientId ||
      session.metadata.proposalId !== entry.proposalId || session.metadata.attempt !== String(entry.attempt) ||
      (entry.sessionId && entry.sessionId !== session.id)) return false;
  const update = await prisma.quoteInstallment.updateMany({
    where: {id: entry.id, liveMode, attempt: entry.attempt, paidAt: null, OR: [{sessionId: null}, {sessionId: session.id}]},
    data: {sessionId: session.id, paidAt: providerDate(created) ?? new Date(), invoiceId: typeof session.invoice === "string" ? session.invoice : session.invoice?.id},
  });
  return update.count > 0 || !!(await prisma.quoteInstallment.findFirst({where: {id: entry.id, paidAt: {not: null}, sessionId: session.id}, select: {id: true}}));
}

export async function reconcileQuoteRefund(event: Stripe.ChargeRefundedEvent, mode: QuotePaymentMode) {
  const charge = event.data.object;
  const attempt = Number(charge.metadata.attempt);
  const liveMode = mode === "live";
  if (charge.livemode !== liveMode || charge.metadata.kind !== paymentKind(mode) || !charge.metadata.entryId ||
    !charge.metadata.proposalId || !Number.isInteger(attempt) || attempt < 1 || charge.currency !== "usd" ||
    !Number.isSafeInteger(charge.amount_refunded) || charge.amount_refunded <= 0 || charge.amount_refunded > charge.amount) return;
  const where = {id: charge.metadata.entryId, proposalId: charge.metadata.proposalId, liveMode,
    attempt, amountCents: charge.amount, ...(liveMode ? {authorizedAt: {not: null}} : {})};
  const prior = event.data.previous_attributes?.amount_refunded;
  const occurredAt = providerDate(event.created);
  await prisma.$transaction(async db => {
    const entry = await db.quoteInstallment.findFirst({where, select: {id: true}});
    if (!entry) return;
    await db.quoteInstallment.updateMany({
      where: {...where, refundedCents: {lt: charge.amount_refunded}},
      data: {refundedCents: charge.amount_refunded},
    });
    if (occurredAt && Number.isSafeInteger(prior) && prior! >= 0 && prior! < charge.amount_refunded && event.id) {
      await db.quoteRefundEvent.createMany({data: {installmentId: entry.id, providerEventId: event.id,
        occurredAt, priorCents: prior!, cumulativeCents: charge.amount_refunded}, skipDuplicates: true});
    }
  });
}
