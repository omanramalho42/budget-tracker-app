-- Idioma dos avisos (WhatsApp, SMS, e-mail e push). Nulo: segue o idioma do app.
ALTER TABLE "User" ADD COLUMN "messageLanguage" TEXT;
