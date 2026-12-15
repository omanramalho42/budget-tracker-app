-- AlterTable
ALTER TABLE "BankAccount" ADD COLUMN "currency" TEXT NOT NULL DEFAULT 'BRL';

-- Contas já existentes passam a usar a moeda escolhida pelo usuário no /wizard
UPDATE "BankAccount" AS b
SET "currency" = s."currency"
FROM "UserSettings" AS s
WHERE s."userId" = b."userId";
