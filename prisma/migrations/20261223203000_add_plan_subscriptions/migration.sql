CREATE TABLE "PlanSubscription" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL REFERENCES "BillingAccount"("userId") ON DELETE CASCADE ON UPDATE CASCADE,
    "plan" "PaidPlan" NOT NULL,
    "status" TEXT NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "months" INTEGER NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "canceledAt" TIMESTAMP(3),
    "endsAt" TIMESTAMP(3),
    "refundedAt" TIMESTAMP(3),
    "refundedCents" INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX "PlanSubscription_userId_refundedAt_idx" ON "PlanSubscription"("userId", "refundedAt");
CREATE INDEX "PlanSubscription_startedAt_idx" ON "PlanSubscription"("startedAt");
CREATE INDEX "PlanSubscription_canceledAt_idx" ON "PlanSubscription"("canceledAt");
