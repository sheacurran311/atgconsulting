CREATE TABLE "FitCallRevision" (
  "fitCallId" TEXT NOT NULL,
  "revision" INTEGER NOT NULL,
  "answersJson" TEXT NOT NULL,
  "status" TEXT NOT NULL,
  "recordedAt" TIMESTAMP(3) NOT NULL,
  "actorUserId" TEXT,
  CONSTRAINT "FitCallRevision_pkey" PRIMARY KEY ("fitCallId", "revision"),
  CONSTRAINT "FitCallRevision_fitCallId_fkey" FOREIGN KEY ("fitCallId") REFERENCES "FitCallOutcome"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "FitCallRevision" ("fitCallId","revision","answersJson","status","recordedAt")
SELECT "id","revision","answersJson","status","updatedAt" FROM "FitCallOutcome";
