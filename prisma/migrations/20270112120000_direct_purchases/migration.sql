-- AlterTable
ALTER TABLE "WishItem" ADD COLUMN "description" TEXT;

-- a foto mostrada no chat pode ser de um produto sem lançamento
ALTER TABLE "MessageReceipt" ALTER COLUMN "transactionId" DROP NOT NULL;
ALTER TABLE "MessageReceipt" ADD COLUMN "proofId" TEXT;

-- CreateIndex
CREATE INDEX "MessageReceipt_proofId_idx" ON "MessageReceipt"("proofId");

-- AddForeignKey
ALTER TABLE "MessageReceipt" ADD CONSTRAINT "MessageReceipt_proofId_fkey" FOREIGN KEY ("proofId") REFERENCES "WishProof"("id") ON DELETE CASCADE ON UPDATE CASCADE;
