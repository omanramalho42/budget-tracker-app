-- Convite para quem deve aceitar um lembrete por email no dia combinado.
-- CreateTable
CREATE TABLE "ReminderInvite" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "token" TEXT NOT NULL,
    "emailToken" TEXT NOT NULL,
    "email" TEXT,
    "language" TEXT,
    "country" TEXT,
    "confirmationsSent" INTEGER NOT NULL DEFAULT 0,
    "acceptedAt" TIMESTAMP(3),
    "declinedAt" TIMESTAMP(3),
    "sentFor" DATE,
    "reminderId" TEXT NOT NULL,

    CONSTRAINT "ReminderInvite_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReminderOptOut" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "emailHash" TEXT NOT NULL,
    "userId" TEXT NOT NULL,

    CONSTRAINT "ReminderOptOut_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ReminderInvite_token_key" ON "ReminderInvite"("token");

-- CreateIndex
CREATE UNIQUE INDEX "ReminderInvite_emailToken_key" ON "ReminderInvite"("emailToken");

-- CreateIndex
CREATE UNIQUE INDEX "ReminderInvite_reminderId_key" ON "ReminderInvite"("reminderId");

-- CreateIndex
CREATE UNIQUE INDEX "ReminderOptOut_userId_emailHash_key" ON "ReminderOptOut"("userId", "emailHash");

-- AddForeignKey
ALTER TABLE "ReminderInvite" ADD CONSTRAINT "ReminderInvite_reminderId_fkey" FOREIGN KEY ("reminderId") REFERENCES "Reminder"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReminderOptOut" ADD CONSTRAINT "ReminderOptOut_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
