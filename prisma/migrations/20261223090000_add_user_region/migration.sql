-- País e idioma do usuário. Nulos nas contas existentes: seguem em português.
ALTER TABLE "UserSettings" ADD COLUMN "country" TEXT,
ADD COLUMN "language" TEXT;
