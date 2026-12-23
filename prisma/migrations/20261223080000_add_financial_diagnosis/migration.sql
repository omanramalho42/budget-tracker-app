ALTER TABLE "UserSettings" ADD COLUMN "diagnosisCredits" INTEGER NOT NULL DEFAULT 3;

CREATE TABLE "FinancialDiagnosis" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "answers" JSONB NOT NULL,
    "summary" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "FinancialDiagnosis_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "FinancialDiagnosis_userId_createdAt_idx" ON "FinancialDiagnosis"("userId", "createdAt");
ALTER TABLE "FinancialDiagnosis" ADD CONSTRAINT "FinancialDiagnosis_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
