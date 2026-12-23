-- AlterTable
ALTER TABLE "User" ADD COLUMN "whatsappWelcomedAt" TIMESTAMP(3);

-- Quem já usava o WhatsApp não é novo: não recebe o vídeo de boas-vindas
UPDATE "User" SET "whatsappWelcomedAt" = CURRENT_TIMESTAMP WHERE "whatsappLinkedAt" IS NOT NULL;
