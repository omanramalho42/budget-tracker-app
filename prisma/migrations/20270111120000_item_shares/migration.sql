-- AlterTable
ALTER TABLE "SocialInvite" ADD COLUMN "itemsId" TEXT;

-- CreateTable
CREATE TABLE "ItemShare" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "issuer" TEXT,
    "currency" TEXT NOT NULL,
    "note" TEXT,
    "entries" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "seenAt" TIMESTAMP(3),
    "applied" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "senderTook" BOOLEAN NOT NULL DEFAULT false,
    "senderId" TEXT NOT NULL,
    "recipientId" TEXT,

    CONSTRAINT "ItemShare_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SocialInvite_itemsId_idx" ON "SocialInvite"("itemsId");
CREATE INDEX "ItemShare_recipientId_status_idx" ON "ItemShare"("recipientId", "status");
CREATE INDEX "ItemShare_senderId_createdAt_idx" ON "ItemShare"("senderId", "createdAt");

-- AddForeignKey
ALTER TABLE "ItemShare" ADD CONSTRAINT "ItemShare_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ItemShare" ADD CONSTRAINT "ItemShare_recipientId_fkey" FOREIGN KEY ("recipientId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SocialInvite" ADD CONSTRAINT "SocialInvite_itemsId_fkey" FOREIGN KEY ("itemsId") REFERENCES "ItemShare"("id") ON DELETE CASCADE ON UPDATE CASCADE;
