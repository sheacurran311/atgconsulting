INSERT INTO "User" ("id", "email") VALUES ('migration-user', 'migration@example.invalid');
INSERT INTO "Client" ("id", "userId", "company", "tier", "updatedAt")
VALUES ('migration-client', 'migration-user', 'Legacy company', 'GUIDED', '2026-01-01');
INSERT INTO "Consultation" ("id", "clientId", "title", "updatedAt")
VALUES ('migration-call', 'migration-client', 'Legacy review', '2026-01-01');
INSERT INTO "ActionItem" ("id", "consultationId", "text", "done")
VALUES ('migration-action', 'migration-call', 'Legacy delivery action', true);
INSERT INTO "Document" ("id", "clientId", "title", "storageKey", "mime", "size")
VALUES ('migration-document', 'migration-client', 'Legacy agreement', 'fixture-key', 'application/pdf', 42);
INSERT INTO "DiscoveryIntake" ("id", "clientId", "consentGiven", "expiresAt", "updatedAt")
VALUES ('migration-intake', 'migration-client', true, '2030-01-01', '2026-01-01');
INSERT INTO "FitCallOutcome" ("id", "discoveryIntakeId", "answersJson", "status", "revision", "updatedAt")
VALUES ('migration-fit', 'migration-intake', '{"detail":"legacy answer"}', 'completed', 7, '2026-01-02');
INSERT INTO "DiscoveryProposal" ("id", "discoveryIntakeId", "status", "approvedAt", "acceptedAt", "fitCallRevision", "updatedAt")
VALUES ('migration-proposal', 'migration-intake', 'portal_published', '2026-01-03', '2026-01-04', 7, '2026-01-04');
INSERT INTO "QuoteInstallment" ("id", "proposalId", "stage", "clientId", "amountCents", "sessionId", "refundedCents", "paidAt")
VALUES ('migration-payment', 'migration-proposal', 1, 'migration-client', 100000, 'migration-session', 20000, '2026-01-05');
INSERT INTO "AtgProspect" ("id", "domain", "businessName", "website", "updatedAt")
VALUES ('migration-prospect', 'migration.example.invalid', 'Legacy prospect', 'https://migration.example.invalid', '2026-01-01');
