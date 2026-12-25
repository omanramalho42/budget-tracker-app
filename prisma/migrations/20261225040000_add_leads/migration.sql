-- Quem entrou na lista da página pública para receber o ebook e o trailer.
-- Fica fora de "User" porque a pessoa ainda não tem conta.
CREATE TABLE "Lead" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "language" TEXT NOT NULL,
    "country" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "consentAt" TIMESTAMP(3) NOT NULL,
    "emailSentAt" TIMESTAMP(3),
    "unsubscribedAt" TIMESTAMP(3),

    CONSTRAINT "Lead_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Lead_email_key" ON "Lead"("email");
CREATE UNIQUE INDEX "Lead_token_key" ON "Lead"("token");
CREATE INDEX "Lead_phone_idx" ON "Lead"("phone");

-- Pedidos do último dia, para limitar os seguidos. O IP não é guardado.
CREATE TABLE "LeadRequest" (
    "id" TEXT NOT NULL,
    "ipHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LeadRequest_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "LeadRequest_ipHash_createdAt_idx" ON "LeadRequest"("ipHash", "createdAt");
CREATE INDEX "LeadRequest_createdAt_idx" ON "LeadRequest"("createdAt");

-- Último envio a cada número, mesmo que o contato troque de telefone.
CREATE TABLE "LeadWhatsApp" (
    "phone" TEXT NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LeadWhatsApp_pkey" PRIMARY KEY ("phone")
);
