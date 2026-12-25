-- Contas a pagar e valores a receber, com aviso só para a própria pessoa.
-- AlterTable
ALTER TABLE "BudgetNotification" ADD COLUMN "data" JSONB;

-- CreateTable
CREATE TABLE "Reminder" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "kind" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "paidAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL,
    "dueDate" DATE NOT NULL,
    "dueDay" INTEGER NOT NULL,
    "recurrence" "RECURRENCEINTERVAL",
    "daysBefore" INTEGER NOT NULL DEFAULT 3,
    "notifiedStage" TEXT,
    "phone" TEXT,
    "settledAt" TIMESTAMP(3),
    "categoryId" TEXT,
    "userId" TEXT NOT NULL,

    CONSTRAINT "Reminder_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Reminder_userId_settledAt_dueDate_idx" ON "Reminder"("userId", "settledAt", "dueDate");

-- CreateIndex
CREATE INDEX "Reminder_settledAt_dueDate_idx" ON "Reminder"("settledAt", "dueDate");

-- AddForeignKey
ALTER TABLE "Reminder" ADD CONSTRAINT "Reminder_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reminder" ADD CONSTRAINT "Reminder_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
