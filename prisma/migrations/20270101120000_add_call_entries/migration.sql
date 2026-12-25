ALTER TABLE "ReminderCall" ADD COLUMN "transcript" JSONB;

CREATE TABLE "CallEntry" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "position" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "description" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "categoryId" TEXT,
    "userId" TEXT NOT NULL,

    CONSTRAINT "CallEntry_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "CallEntry_userId_createdAt_idx" ON "CallEntry"("userId", "createdAt");

ALTER TABLE "CallEntry" ADD CONSTRAINT "CallEntry_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "CallEntry" ADD CONSTRAINT "CallEntry_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
