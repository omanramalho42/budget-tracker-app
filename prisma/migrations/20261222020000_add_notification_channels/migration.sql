ALTER TABLE "BudgetNotification"
  ADD COLUMN "emailProcessedAt" TIMESTAMP(3),
  ADD COLUMN "smsProcessedAt" TIMESTAMP(3);

CREATE TABLE "BudgetNotificationPreference" (
  "userId" TEXT PRIMARY KEY REFERENCES "User"("id") ON DELETE CASCADE,
  "emailEnabledAt" TIMESTAMP(3),
  "smsEnabledAt" TIMESTAMP(3)
);
