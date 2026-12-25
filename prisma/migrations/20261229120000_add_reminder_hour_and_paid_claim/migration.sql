-- AlterTable
ALTER TABLE "Reminder" ADD COLUMN "hour" INTEGER NOT NULL DEFAULT 8;

-- quem deve já recebia às 9h
UPDATE "Reminder" SET "hour" = 9 WHERE "kind" = 'receivable';

-- AlterTable
ALTER TABLE "ReminderInvite" ADD COLUMN "paidClaimedAt" TIMESTAMP(3);
