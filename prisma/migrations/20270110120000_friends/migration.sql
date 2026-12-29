-- AlterTable
ALTER TABLE "User" ADD COLUMN "username" TEXT;
ALTER TABLE "SavingsDeposit" ADD COLUMN "authorId" TEXT;

-- CreateTable
CREATE TABLE "Friendship" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lowId" TEXT NOT NULL,
    "highId" TEXT NOT NULL,

    CONSTRAINT "Friendship_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SocialInvite" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "token" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "respondedAt" TIMESTAMP(3),
    "senderId" TEXT NOT NULL,
    "recipientId" TEXT,
    "goalId" TEXT,
    "shareId" TEXT,

    CONSTRAINT "SocialInvite_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "GoalMember" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "goalId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,

    CONSTRAINT "GoalMember_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SharedBill" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "title" TEXT NOT NULL,
    "totalCents" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'BRL',
    "date" DATE NOT NULL,
    "ownerId" TEXT NOT NULL,
    "transactionId" TEXT,

    CONSTRAINT "SharedBill_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "BillShare" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "billId" TEXT NOT NULL,
    "personId" TEXT,
    "name" TEXT NOT NULL,
    "cents" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "expenseRecorded" BOOLEAN NOT NULL DEFAULT false,
    "incomeRecorded" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "BillShare_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");
CREATE INDEX "SavingsDeposit_authorId_idx" ON "SavingsDeposit"("authorId");
CREATE INDEX "Friendship_highId_idx" ON "Friendship"("highId");
CREATE UNIQUE INDEX "Friendship_lowId_highId_key" ON "Friendship"("lowId", "highId");
CREATE UNIQUE INDEX "SocialInvite_token_key" ON "SocialInvite"("token");
CREATE INDEX "SocialInvite_recipientId_status_idx" ON "SocialInvite"("recipientId", "status");
CREATE INDEX "SocialInvite_senderId_status_idx" ON "SocialInvite"("senderId", "status");
CREATE INDEX "SocialInvite_goalId_idx" ON "SocialInvite"("goalId");
CREATE INDEX "SocialInvite_shareId_idx" ON "SocialInvite"("shareId");
CREATE INDEX "GoalMember_userId_idx" ON "GoalMember"("userId");
CREATE UNIQUE INDEX "GoalMember_goalId_userId_key" ON "GoalMember"("goalId", "userId");
CREATE UNIQUE INDEX "SharedBill_transactionId_key" ON "SharedBill"("transactionId");
CREATE INDEX "SharedBill_ownerId_date_idx" ON "SharedBill"("ownerId", "date");
CREATE INDEX "BillShare_personId_status_idx" ON "BillShare"("personId", "status");
CREATE UNIQUE INDEX "BillShare_billId_personId_key" ON "BillShare"("billId", "personId");

-- AddForeignKey
ALTER TABLE "SavingsDeposit" ADD CONSTRAINT "SavingsDeposit_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Friendship" ADD CONSTRAINT "Friendship_lowId_fkey" FOREIGN KEY ("lowId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Friendship" ADD CONSTRAINT "Friendship_highId_fkey" FOREIGN KEY ("highId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "GoalMember" ADD CONSTRAINT "GoalMember_goalId_fkey" FOREIGN KEY ("goalId") REFERENCES "SavingsGoal"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "GoalMember" ADD CONSTRAINT "GoalMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SharedBill" ADD CONSTRAINT "SharedBill_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SharedBill" ADD CONSTRAINT "SharedBill_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "Transaction"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "BillShare" ADD CONSTRAINT "BillShare_billId_fkey" FOREIGN KEY ("billId") REFERENCES "SharedBill"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BillShare" ADD CONSTRAINT "BillShare_personId_fkey" FOREIGN KEY ("personId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "SocialInvite" ADD CONSTRAINT "SocialInvite_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SocialInvite" ADD CONSTRAINT "SocialInvite_recipientId_fkey" FOREIGN KEY ("recipientId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SocialInvite" ADD CONSTRAINT "SocialInvite_goalId_fkey" FOREIGN KEY ("goalId") REFERENCES "SavingsGoal"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SocialInvite" ADD CONSTRAINT "SocialInvite_shareId_fkey" FOREIGN KEY ("shareId") REFERENCES "BillShare"("id") ON DELETE CASCADE ON UPDATE CASCADE;
