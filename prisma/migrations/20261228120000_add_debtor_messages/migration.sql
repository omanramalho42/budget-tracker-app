-- Registro dos lembretes enviados a quem aceitou o convite, sem dados da pessoa.
-- CreateTable
CREATE TABLE "DebtorMessage" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dedupeKey" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'sending',
    "error" TEXT,
    "userId" TEXT NOT NULL,

    CONSTRAINT "DebtorMessage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DebtorMessage_dedupeKey_key" ON "DebtorMessage"("dedupeKey");

-- CreateIndex
CREATE INDEX "DebtorMessage_userId_createdAt_idx" ON "DebtorMessage"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "DebtorMessage_createdAt_idx" ON "DebtorMessage"("createdAt");

-- AddForeignKey
ALTER TABLE "DebtorMessage" ADD CONSTRAINT "DebtorMessage_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
