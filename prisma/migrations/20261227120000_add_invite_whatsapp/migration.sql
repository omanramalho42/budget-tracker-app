-- Quem deve pode aceitar o lembrete pelo WhatsApp, em vez do email.
-- AlterTable
ALTER TABLE "ReminderInvite" ADD COLUMN "whatsapp" TEXT;

-- CreateIndex
CREATE INDEX "ReminderInvite_whatsapp_idx" ON "ReminderInvite"("whatsapp");
