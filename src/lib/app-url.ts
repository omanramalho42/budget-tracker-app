/** Endereço público do app, para links em mensagens enviadas fora dele. */
export function appUrl(path: string) {
  const {
    APP_URL,
    NEXT_PUBLIC_APP_URL: publicUrl,
    VERCEL_PROJECT_PRODUCTION_URL: production,
    TWILIO_WHATSAPP_WEBHOOK_URL: webhook,
  } = process.env
  const base =
    APP_URL || publicUrl || (production && `https://${production}`) || webhook
  if (!base) throw new Error('Defina APP_URL com o endereço público do app.')
  return new URL(path, base).href
}

const OFFICIAL = 'https://www.budget-tracker.com.br'
/** Túnel e máquina local: só existem enquanto alguém está desenvolvendo. */
const TEMPORARY = /(^|\.)(ngrok(-free)?\.(app|dev|io)|trycloudflare\.com|loca\.lt|localhost)$|^(127|10|192\.168)\./

/** Link que vai dentro de um email ou mensagem. Nunca é o do túnel de testes. */
export function publicUrl(path: string) {
  let base = OFFICIAL
  try {
    const current = new URL(appUrl('/'))
    if (!TEMPORARY.test(current.hostname)) base = current.origin
  } catch {
    // sem endereço configurado, vale o oficial
  }
  return new URL(path, base).href
}
