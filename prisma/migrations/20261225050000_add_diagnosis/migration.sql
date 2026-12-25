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

-- CreateTable
CREATE TABLE "QuizAnalysis" (
    "id" TEXT NOT NULL,
    "visitorHash" TEXT NOT NULL,
    "ipHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "QuizAnalysis_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "QuizAnalysis_visitorHash_createdAt_idx" ON "QuizAnalysis"("visitorHash", "createdAt");

-- CreateIndex
CREATE INDEX "QuizAnalysis_ipHash_createdAt_idx" ON "QuizAnalysis"("ipHash", "createdAt");

-- CreateIndex
CREATE INDEX "QuizAnalysis_createdAt_idx" ON "QuizAnalysis"("createdAt");
