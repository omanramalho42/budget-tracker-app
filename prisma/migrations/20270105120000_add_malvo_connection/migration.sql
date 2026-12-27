CREATE TABLE "MalvoConnection" (
    "itemId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "institution" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "MalvoConnection_pkey" PRIMARY KEY ("itemId")
);

CREATE INDEX "MalvoConnection_userId_idx" ON "MalvoConnection"("userId");
ALTER TABLE "MalvoConnection" ADD CONSTRAINT "MalvoConnection_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
