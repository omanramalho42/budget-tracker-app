import 'server-only'

export function getVapidConfig() {
  const {
    VAPID_SUBJECT: subject,
    VAPID_PRIVATE_KEY: privateKey,
  } = process.env
  const publicKey = process.env.VAPID_PUBLIC_KEY || process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
  if (!subject || !publicKey || !privateKey) return null
  return {
    // o envio só aceita um endereço completo, e é comum salvar só o email
    subject: /^[^\s:@]+@[^\s:@]+$/.test(subject) ? `mailto:${subject}` : subject,
    publicKey,
    privateKey,
  }
}

const pushHosts = [
  'fcm.googleapis.com',
  'updates.push.services.mozilla.com',
  'push.apple.com',
  'notify.windows.com',
]

export function isPushEndpoint(value: string) {
  try {
    const url = new URL(value)
    return (
      url.protocol === 'https:' &&
      !url.username &&
      !url.password &&
      !url.port &&
      pushHosts.some(
        (host) => url.hostname === host || url.hostname.endsWith('.' + host),
      )
    )
  } catch {
    return false
  }
}
