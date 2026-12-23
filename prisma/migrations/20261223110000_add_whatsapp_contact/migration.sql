-- Idioma escolhido na conversa do WhatsApp. Fica fora de "User" porque a
-- pergunta vem antes de o número ser vinculado a uma conta.
CREATE TABLE "WhatsAppContact" (
    "from" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "language" TEXT,
    "askedAt" TIMESTAMP(3),

    CONSTRAINT "WhatsAppContact_pkey" PRIMARY KEY ("from")
);
