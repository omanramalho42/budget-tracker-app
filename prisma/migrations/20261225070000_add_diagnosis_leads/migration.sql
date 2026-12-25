-- Quem deixou o email ao terminar o diagnóstico da página pública.
-- Sem valores em dinheiro: só a nota, o perfil e as escolhas que orientam o contato.
CREATE TABLE "DiagnosisLead" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "language" TEXT NOT NULL,
    "country" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "profile" TEXT NOT NULL,
    "goal" TEXT NOT NULL,
    "leak" TEXT,
    "firstStep" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "consentAt" TIMESTAMP(3) NOT NULL,
    "emailSentAt" TIMESTAMP(3),
    "unsubscribedAt" TIMESTAMP(3),

    CONSTRAINT "DiagnosisLead_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "DiagnosisLead_email_key" ON "DiagnosisLead"("email");
CREATE UNIQUE INDEX "DiagnosisLead_token_key" ON "DiagnosisLead"("token");
CREATE INDEX "DiagnosisLead_createdAt_idx" ON "DiagnosisLead"("createdAt");

-- Só tem efeito para o admin: avisar quando chega um lead do diagnóstico.
ALTER TABLE "BudgetNotificationPreference" ADD COLUMN "leadAlertsEnabled" BOOLEAN NOT NULL DEFAULT true;
