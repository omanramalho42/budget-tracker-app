ALTER TABLE "AssistantMessage" ADD COLUMN "photoUrl" TEXT;

CREATE TABLE "DocumentDraft" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "direction" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "photoUrl" TEXT NOT NULL,
    "messageId" TEXT NOT NULL,

    CONSTRAINT "DocumentDraft_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "DocumentDraft_messageId_idx" ON "DocumentDraft"("messageId");

ALTER TABLE "DocumentDraft" ADD CONSTRAINT "DocumentDraft_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "AssistantMessage"("id") ON DELETE CASCADE ON UPDATE CASCADE;
