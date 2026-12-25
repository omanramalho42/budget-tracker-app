-- AlterTable
ALTER TABLE "Reminder" ADD COLUMN     "channels" TEXT[] DEFAULT ARRAY['whatsapp', 'email', 'sms']::TEXT[],
ADD COLUMN     "pausedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "ReminderInvite" ADD COLUMN     "sms" TEXT;
