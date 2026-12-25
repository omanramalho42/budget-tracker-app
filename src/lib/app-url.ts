/** Endereço público do app, para links em mensagens enviadas fora dele. */
export function appUrl(path: string) {
  const {
    APP_URL,
    VERCEL_PROJECT_PRODUCTION_URL: production,
    TWILIO_WHATSAPP_WEBHOOK_URL: webhook,
  } = process.env
  const base = APP_URL || (production && `https://${production}`) || webhook
  if (!base) throw new Error('Defina APP_URL com o endereço público do app.')
  return new URL(path, base).href
}
