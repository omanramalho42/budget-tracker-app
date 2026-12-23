ALTER TABLE "UserSettings"
ADD COLUMN "themeMode" TEXT NOT NULL DEFAULT 'dark',
ADD COLUMN "accentColor" TEXT NOT NULL DEFAULT 'purple';
