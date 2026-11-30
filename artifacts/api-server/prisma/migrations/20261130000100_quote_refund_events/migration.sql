CREATE TABLE "QuoteRefundEvent" (
    "installmentId" TEXT NOT NULL,
    "providerEventId" TEXT NOT NULL,
    "occurredAt" TIMESTAMP(3) NOT NULL,
    "priorCents" INTEGER NOT NULL,
    "cumulativeCents" INTEGER NOT NULL,
    CONSTRAINT "QuoteRefundEvent_pkey" PRIMARY KEY ("installmentId", "providerEventId"),
    CONSTRAINT "QuoteRefundEvent_installmentId_fkey" FOREIGN KEY ("installmentId")
        REFERENCES "QuoteInstallment"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "QuoteRefundEvent_amounts_check" CHECK ("priorCents" >= 0 AND "cumulativeCents" > "priorCents")
);
