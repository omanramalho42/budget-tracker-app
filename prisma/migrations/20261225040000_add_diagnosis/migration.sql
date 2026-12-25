-- CreateTable
CREATE TABLE "Diagnosis" (
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "answers" JSONB NOT NULL,
    "goalId" TEXT,
    "assistantId" TEXT,

    CONSTRAINT "Diagnosis_pkey" PRIMARY KEY ("userId")
);

-- CreateIndex
CREATE UNIQUE INDEX "Diagnosis_goalId_key" ON "Diagnosis"("goalId");

-- CreateIndex
CREATE UNIQUE INDEX "Diagnosis_assistantId_key" ON "Diagnosis"("assistantId");

-- AddForeignKey
ALTER TABLE "Diagnosis" ADD CONSTRAINT "Diagnosis_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Diagnosis" ADD CONSTRAINT "Diagnosis_goalId_fkey" FOREIGN KEY ("goalId") REFERENCES "SavingsGoal"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Diagnosis" ADD CONSTRAINT "Diagnosis_assistantId_fkey" FOREIGN KEY ("assistantId") REFERENCES "FinancialAssistant"("id") ON DELETE SET NULL ON UPDATE CASCADE;
