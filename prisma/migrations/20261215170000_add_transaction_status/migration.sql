ALTER TABLE "Transaction" ADD COLUMN "isActive" BOOLEAN NOT NULL DEFAULT true;
CREATE INDEX "Transaction_userId_isActive_date_idx" ON "Transaction"("userId", "isActive", "date");
