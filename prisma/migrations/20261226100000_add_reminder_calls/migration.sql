-- Ligação do Monny para a própria pessoa, no dia do vencimento.
-- AlterTable
ALTER TABLE "BudgetNotificationPreference" ADD COLUMN "callEnabledAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "ReminderCall" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dedupeKey" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'calling',
    "error" TEXT,
    "sessionId" TEXT,
    "answeredAt" TIMESTAMP(3),
    "endedAt" TIMESTAMP(3),
    "userId" TEXT NOT NULL,

    CONSTRAINT "ReminderCall_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ReminderCall_dedupeKey_key" ON "ReminderCall"("dedupeKey");

-- CreateIndex
CREATE INDEX "ReminderCall_userId_createdAt_idx" ON "ReminderCall"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "ReminderCall" ADD CONSTRAINT "ReminderCall_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
