ALTER TABLE "BudgetNotification"
  ADD COLUMN "whatsappProcessedAt" TIMESTAMP(3),
  ADD COLUMN "dismissedAt" TIMESTAMP(3);

ALTER TABLE "BudgetNotificationPreference"
  ADD COLUMN "whatsappEnabledAt" TIMESTAMP(3);
