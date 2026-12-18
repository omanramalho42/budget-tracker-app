-- AlterTable
ALTER TABLE "User" ADD COLUMN     "whatsappLinkCode" TEXT,
ADD COLUMN     "whatsappLinkCodeExpiresAt" TIMESTAMP(3),
ADD COLUMN     "whatsappLinkedAt" TIMESTAMP(3),
ADD COLUMN     "whatsappNumber" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "User_whatsappNumber_key" ON "User"("whatsappNumber");

-- CreateIndex
CREATE UNIQUE INDEX "User_whatsappLinkCode_key" ON "User"("whatsappLinkCode");
