-- CreateTable
CREATE TABLE "ReminderDraft" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "data" JSONB NOT NULL,
    "currency" TEXT NOT NULL,
    "reminderId" TEXT,
    "messageId" TEXT NOT NULL,

    CONSTRAINT "ReminderDraft_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ReminderDraft_messageId_idx" ON "ReminderDraft"("messageId");

-- AddForeignKey
ALTER TABLE "ReminderDraft" ADD CONSTRAINT "ReminderDraft_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "AssistantMessage"("id") ON DELETE CASCADE ON UPDATE CASCADE;
