ALTER TABLE "BillingAccount" ADD COLUMN "openFinanceCustomerId" TEXT;
CREATE UNIQUE INDEX "BillingAccount_openFinanceCustomerId_key" ON "BillingAccount"("openFinanceCustomerId");
