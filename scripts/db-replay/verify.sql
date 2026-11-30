DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "User" u JOIN "Client" c ON c."userId" = u.id
    WHERE u.id = 'migration-user' AND c.id = 'migration-client' AND c.tier = 'GUIDED' AND c.company = 'Legacy company')
  THEN RAISE EXCEPTION 'Existing entitlement or tenant lost'; END IF;
  IF NOT EXISTS (SELECT 1 FROM "ActionItem" a JOIN "Consultation" c ON c.id = a."consultationId"
    WHERE a.id = 'migration-action' AND c."clientId" = 'migration-client' AND a.done AND a."clientVisible"
    AND a.text = 'Legacy delivery action' AND a."specificationId" IS NULL)
  THEN RAISE EXCEPTION 'Existing delivery action changed'; END IF;
  IF NOT EXISTS (SELECT 1 FROM "Document" WHERE id = 'migration-document' AND "clientId" = 'migration-client'
    AND "storageKey" = 'fixture-key' AND "visibleToClient" AND "contentSha256" IS NULL)
  THEN RAISE EXCEPTION 'Existing custody changed or digest invented'; END IF;
  IF NOT EXISTS (SELECT 1 FROM "DiscoveryIntake" i JOIN "DiscoveryProposal" p ON p."discoveryIntakeId" = i.id
    JOIN "FitCallOutcome" f ON f."discoveryIntakeId" = i.id
    JOIN "FitCallRevision" r ON r."fitCallId" = f.id AND r.revision = f.revision
    WHERE i.id = 'migration-intake' AND i."consentGiven" AND i."acquisitionJson" IS NULL
    AND p."acceptedAt" = '2026-01-04' AND p."fitCallRevision" = 7
    AND r."answersJson" = '{"detail":"legacy answer"}' AND r.status = 'completed' AND r."recordedAt" = '2026-01-02')
  THEN RAISE EXCEPTION 'Existing acceptance or exact fit-call revision lost'; END IF;
  IF NOT EXISTS (SELECT 1 FROM "QuoteInstallment" WHERE id = 'migration-payment' AND "amountCents" = 100000
    AND "refundedCents" = 20000 AND NOT "liveMode" AND "authorizedAt" IS NULL AND "paidAt" = '2026-01-05')
    OR EXISTS (SELECT 1 FROM "QuoteRefundEvent" WHERE "installmentId" = 'migration-payment')
  THEN RAISE EXCEPTION 'Historical payment/refund changed or event dates invented'; END IF;
  IF NOT EXISTS (SELECT 1 FROM "AtgProspect" WHERE id = 'migration-prospect' AND domain = 'migration.example.invalid')
  THEN RAISE EXCEPTION 'Existing prospect identity lost'; END IF;
END $$;

DELETE FROM "AtgProspect" WHERE id = 'migration-prospect';
DELETE FROM "QuoteInstallment" WHERE id = 'migration-payment';
DELETE FROM "DiscoveryProposal" WHERE id = 'migration-proposal';
DELETE FROM "DiscoveryIntake" WHERE id = 'migration-intake';
DELETE FROM "User" WHERE id = 'migration-user';
