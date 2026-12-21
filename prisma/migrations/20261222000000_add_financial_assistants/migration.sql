CREATE TYPE "FinancialAssistantKind" AS ENUM ('CATEGORY_BUDGET', 'CATEGORY_INCREASE', 'UPCOMING_RECURRING');

CREATE TABLE "FinancialAssistant" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "kind" "FinancialAssistantKind" NOT NULL,
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  "categoryId" TEXT,
  "limitCents" INTEGER,
  "threshold" INTEGER NOT NULL,
  "currency" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "FinancialAssistant_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "FinancialAssistant_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE,
  CONSTRAINT "FinancialAssistant_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE SET NULL,
  CONSTRAINT "FinancialAssistant_configuration_check" CHECK (
    ("kind" = 'CATEGORY_BUDGET' AND "limitCents" > 0 AND "limitCents" IS NOT NULL AND "threshold" BETWEEN 1 AND 100)
    OR ("kind" = 'CATEGORY_INCREASE' AND "limitCents" IS NULL AND "threshold" BETWEEN 1 AND 500)
    OR ("kind" = 'UPCOMING_RECURRING' AND "limitCents" IS NULL AND "threshold" BETWEEN 1 AND 30)
  )
);

CREATE INDEX "FinancialAssistant_userId_createdAt_idx" ON "FinancialAssistant"("userId", "createdAt");
CREATE INDEX "FinancialAssistant_categoryId_idx" ON "FinancialAssistant"("categoryId");
