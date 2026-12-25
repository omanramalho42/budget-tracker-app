CREATE TABLE "InstagramReplySettings" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "keywords" TEXT[],
    "message" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InstagramReplySettings_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "InstagramReply" (
    "commentId" TEXT NOT NULL,
    "recipientId" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "keyword" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InstagramReply_pkey" PRIMARY KEY ("commentId")
);

CREATE INDEX "InstagramReply_createdAt_idx" ON "InstagramReply"("createdAt");

CREATE INDEX "InstagramReply_recipientId_createdAt_idx" ON "InstagramReply"("recipientId", "createdAt");
