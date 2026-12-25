ALTER TABLE "BudgetNotificationPreference" ADD COLUMN "nightCallHour" INTEGER NOT NULL DEFAULT 20;

ALTER TABLE "CallEntry" ADD COLUMN "reminderId" TEXT;
ALTER TABLE "CallEntry" ADD COLUMN "reminderDue" TIMESTAMP(3);

ALTER TABLE "CallEntry" ADD CONSTRAINT "CallEntry_reminderId_fkey" FOREIGN KEY ("reminderId") REFERENCES "Reminder"("id") ON DELETE SET NULL ON UPDATE CASCADE;
