-- CreateEnum
CREATE TYPE "PurchaseStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "PurchaseItemStatus" AS ENUM ('CANDIDATE', 'SELECTED', 'DISCARDED');

-- CreateEnum
CREATE TYPE "PurchasePayment" AS ENUM ('PIX', 'CREDIT_CARD', 'LINK');

-- CreateEnum
CREATE TYPE "AgentStepStatus" AS ENUM ('PENDING', 'RUNNING', 'DONE', 'SKIPPED', 'FAILED');

-- AlterTable
ALTER TABLE "SavingsDeposit" ADD COLUMN     "isYield" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "SavingsGoal" ADD COLUMN     "cdiPercent" DOUBLE PRECISION,
ADD COLUMN     "yieldBase" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "yieldSince" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "CdiRate" (
    "since" TIMESTAMP(3) NOT NULL,
    "annualRate" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "CdiRate_pkey" PRIMARY KEY ("since")
);

-- CreateTable
CREATE TABLE "PurchaseBundle" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "title" TEXT NOT NULL,
    "status" "PurchaseStatus" NOT NULL DEFAULT 'PENDING',
    "currency" TEXT NOT NULL,
    "budget" DOUBLE PRECISION,
    "deliveryDeadline" TIMESTAMP(3),
    "wishes" JSONB NOT NULL,
    "budgetImpactSnapshot" JSONB,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "userId" TEXT NOT NULL,
    "categoryId" TEXT,
    "messageId" TEXT NOT NULL,

    CONSTRAINT "PurchaseBundle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PurchaseBundleItem" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "slot" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "recipient" TEXT,
    "merchant" TEXT,
    "productUrl" TEXT,
    "price" DOUBLE PRECISION NOT NULL,
    "shippingCost" DOUBLE PRECISION,
    "estimatedDeliveryAt" TIMESTAMP(3),
    "status" "PurchaseItemStatus" NOT NULL DEFAULT 'CANDIDATE',
    "isPrimaryPick" BOOLEAN NOT NULL DEFAULT false,
    "source" TEXT NOT NULL,
    "paymentMethod" "PurchasePayment",
    "paymentPayload" TEXT,
    "bundleId" TEXT NOT NULL,
    "transactionId" TEXT,

    CONSTRAINT "PurchaseBundleItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgentRunLog" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "stepIndex" INTEGER NOT NULL,
    "label" TEXT NOT NULL,
    "status" "AgentStepStatus" NOT NULL DEFAULT 'PENDING',
    "bundleId" TEXT NOT NULL,

    CONSTRAINT "AgentRunLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PurchaseBundle_userId_status_createdAt_idx" ON "PurchaseBundle"("userId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "PurchaseBundle_messageId_idx" ON "PurchaseBundle"("messageId");

-- CreateIndex
CREATE INDEX "PurchaseBundle_categoryId_idx" ON "PurchaseBundle"("categoryId");

-- CreateIndex
CREATE UNIQUE INDEX "PurchaseBundleItem_transactionId_key" ON "PurchaseBundleItem"("transactionId");

-- CreateIndex
CREATE INDEX "PurchaseBundleItem_bundleId_slot_idx" ON "PurchaseBundleItem"("bundleId", "slot");

-- CreateIndex
CREATE UNIQUE INDEX "AgentRunLog_bundleId_stepIndex_key" ON "AgentRunLog"("bundleId", "stepIndex");

-- AddForeignKey
ALTER TABLE "PurchaseBundle" ADD CONSTRAINT "PurchaseBundle_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseBundle" ADD CONSTRAINT "PurchaseBundle_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseBundle" ADD CONSTRAINT "PurchaseBundle_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "AssistantMessage"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseBundleItem" ADD CONSTRAINT "PurchaseBundleItem_bundleId_fkey" FOREIGN KEY ("bundleId") REFERENCES "PurchaseBundle"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseBundleItem" ADD CONSTRAINT "PurchaseBundleItem_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "Transaction"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentRunLog" ADD CONSTRAINT "AgentRunLog_bundleId_fkey" FOREIGN KEY ("bundleId") REFERENCES "PurchaseBundle"("id") ON DELETE CASCADE ON UPDATE CASCADE;
