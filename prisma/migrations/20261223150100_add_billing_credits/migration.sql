CREATE TYPE "PaidPlan" AS ENUM ('PREMIUM', 'DELUXE');
CREATE TABLE "BillingAccount" (
    "userId" TEXT NOT NULL PRIMARY KEY REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "trialStartedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "plan" "PaidPlan",
    "subscriptionStatus" TEXT,
    "stripeCustomerId" TEXT UNIQUE,
    "stripeSubscriptionId" TEXT UNIQUE,
    "paidStartedAt" TIMESTAMP(3),
    "paidThrough" TIMESTAMP(3)
);
CREATE INDEX "BillingAccount_subscriptionStatus_paidThrough_userId_idx" ON "BillingAccount"("subscriptionStatus", "paidThrough", "userId");
CREATE TABLE "CreditWindow" (
    "userId" TEXT NOT NULL REFERENCES "BillingAccount"("userId") ON DELETE CASCADE ON UPDATE CASCADE,
    "scope" TEXT NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "used" INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY ("userId", "scope", "startsAt")
);
CREATE TABLE "CreditDebit" (
    "userId" TEXT NOT NULL REFERENCES "BillingAccount"("userId") ON DELETE CASCADE ON UPDATE CASCADE,
    "operationId" TEXT NOT NULL,
    PRIMARY KEY ("userId", "operationId")
);
INSERT INTO "BillingAccount" ("userId") SELECT "id" FROM "User";
