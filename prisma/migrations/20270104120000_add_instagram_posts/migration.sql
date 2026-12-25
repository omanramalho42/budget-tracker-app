ALTER TABLE "InstagramReply" ADD COLUMN     "mediaId" TEXT,
ADD COLUMN     "publicError" TEXT;

ALTER TABLE "InstagramReplySettings" ADD COLUMN     "enabledAt" TIMESTAMP(3),
ADD COLUMN     "publicReplies" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- Já ligada antes desta coluna: a busca vale para os comentários daqui em diante.
UPDATE "InstagramReplySettings" SET "enabledAt" = CURRENT_TIMESTAMP WHERE "enabled";

CREATE TABLE "InstagramToken" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "source" TEXT NOT NULL,
    "sealed" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InstagramToken_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "InstagramPost" (
    "id" TEXT NOT NULL,
    "mediaId" TEXT,
    "videoUrl" TEXT,
    "caption" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "scheduledAt" TIMESTAMP(3),
    "containerId" TEXT,
    "claimedAt" TIMESTAMP(3),
    "error" TEXT,
    "publishedAt" TIMESTAMP(3),
    "permalink" TEXT,
    "thumbnailUrl" TEXT,
    "likes" INTEGER,
    "comments" INTEGER,
    "views" INTEGER,
    "reach" INTEGER,
    "saved" INTEGER,
    "shares" INTEGER,
    "syncedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InstagramPost_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "InstagramPost_mediaId_key" ON "InstagramPost"("mediaId");

CREATE INDEX "InstagramPost_status_scheduledAt_idx" ON "InstagramPost"("status", "scheduledAt");

CREATE INDEX "InstagramPost_publishedAt_idx" ON "InstagramPost"("publishedAt");

CREATE INDEX "InstagramReply_mediaId_idx" ON "InstagramReply"("mediaId");
