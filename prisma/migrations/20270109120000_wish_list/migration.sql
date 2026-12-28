ALTER TABLE "PurchaseBundle" ADD COLUMN "buyAt" DATE;
ALTER TABLE "CallEntry" ADD COLUMN "wishId" TEXT;

CREATE TABLE "WishItem" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "title" TEXT NOT NULL,
    "price" DOUBLE PRECISION NOT NULL,
    "currency" TEXT NOT NULL,
    "merchant" TEXT,
    "productUrl" TEXT,
    "imageUrl" TEXT,
    "wantedAt" DATE,
    "status" TEXT NOT NULL DEFAULT 'wanted',
    "remind" BOOLEAN NOT NULL DEFAULT true,
    "nextAskAt" DATE NOT NULL,
    "askedAt" TIMESTAMP(3),
    "callAskedAt" TIMESTAMP(3),
    "boughtAt" DATE,
    "warrantyUntil" DATE,
    "offerId" TEXT,
    "goalId" TEXT,
    "transactionId" TEXT,
    "userId" TEXT NOT NULL,

    CONSTRAINT "WishItem_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "WishProof" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "kind" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "wishId" TEXT NOT NULL,

    CONSTRAINT "WishProof_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "WishItem_offerId_key" ON "WishItem"("offerId");
CREATE UNIQUE INDEX "WishItem_goalId_key" ON "WishItem"("goalId");
CREATE UNIQUE INDEX "WishItem_transactionId_key" ON "WishItem"("transactionId");
CREATE INDEX "WishItem_userId_status_idx" ON "WishItem"("userId", "status");
CREATE INDEX "WishItem_status_nextAskAt_idx" ON "WishItem"("status", "nextAskAt");
CREATE INDEX "WishProof_wishId_idx" ON "WishProof"("wishId");

ALTER TABLE "WishItem" ADD CONSTRAINT "WishItem_goalId_fkey" FOREIGN KEY ("goalId") REFERENCES "SavingsGoal"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "WishItem" ADD CONSTRAINT "WishItem_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "Transaction"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "WishItem" ADD CONSTRAINT "WishItem_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WishProof" ADD CONSTRAINT "WishProof_wishId_fkey" FOREIGN KEY ("wishId") REFERENCES "WishItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CallEntry" ADD CONSTRAINT "CallEntry_wishId_fkey" FOREIGN KEY ("wishId") REFERENCES "WishItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;
