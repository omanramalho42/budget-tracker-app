-- CreateTable
CREATE TABLE "WhatsAppDraft" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "from" TEXT NOT NULL,
    "messageSid" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "direction" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "data" JSONB NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "userId" TEXT NOT NULL,

    CONSTRAINT "WhatsAppDraft_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "WhatsAppDraft_messageSid_key" ON "WhatsAppDraft"("messageSid");

-- CreateIndex
CREATE INDEX "WhatsAppDraft_userId_status_createdAt_idx" ON "WhatsAppDraft"("userId", "status", "createdAt");

-- AddForeignKey
ALTER TABLE "WhatsAppDraft" ADD CONSTRAINT "WhatsAppDraft_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
