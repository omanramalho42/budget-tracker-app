ALTER TABLE "BudgetNotificationPreference" ADD COLUMN "nightCallDays" INTEGER[] NOT NULL DEFAULT ARRAY[]::INTEGER[];
ALTER TABLE "ReminderCall" ADD COLUMN "kind" TEXT NOT NULL DEFAULT 'reminder';
