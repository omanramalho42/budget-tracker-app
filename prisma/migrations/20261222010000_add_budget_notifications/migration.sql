CREATE TABLE "BudgetNotification" (
  "id" TEXT PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "dedupeKey" TEXT NOT NULL UNIQUE,
  "title" TEXT NOT NULL,
  "message" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "readAt" TIMESTAMP(3),
  "pushProcessedAt" TIMESTAMP(3)
);

CREATE INDEX "BudgetNotification_userId_createdAt_idx" ON "BudgetNotification"("userId", "createdAt");
CREATE INDEX "BudgetNotification_pushProcessedAt_createdAt_idx" ON "BudgetNotification"("pushProcessedAt", "createdAt");

CREATE TABLE "WebPushSubscription" (
  "id" TEXT PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "endpoint" TEXT NOT NULL UNIQUE,
  "p256dh" TEXT NOT NULL,
  "auth" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX "WebPushSubscription_userId_idx" ON "WebPushSubscription"("userId");
