/** Fala com a rota que guarda os aparelhos inscritos no push. */
export async function subscriptionRequest(
  method: 'POST' | 'DELETE' | 'PUT',
  body: object,
  fallbackMessage: string,
  path = '/api/push/subscriptions',
) {
  const response = await fetch(path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  })
  if (!response.ok || response.redirected) {
    const result = await response.json().catch(() => null)
    throw new Error(result?.error || fallbackMessage)
  }
  return response
}

export function keyBytes(value: string) {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/')
  return Uint8Array.from(
    atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')),
    (char) => char.charCodeAt(0),
  )
}

/** A inscrição foi feita com outra chave do servidor e não recebe mais nada. */
export function hasOldKey(subscription: PushSubscription, publicKey: string) {
  const current = subscription.options.applicationServerKey
  if (!current) return false
  const bytes = new Uint8Array(current)
  const key = keyBytes(publicKey)
  return (
    bytes.length !== key.length || !bytes.every((byte, i) => byte === key[i])
  )
}

/**
 * Inscrição deste navegador que o servidor conhece. Desligar o push apaga a
 * inscrição do navegador; se ela ainda existe e o servidor a perdeu, o aparelho
 * volta a ser registrado sozinho. Rejeita quando não dá para conferir: isso não
 * quer dizer que o push está desligado.
 */
export async function syncSubscription(
  worker: ServiceWorkerRegistration,
  publicKey: string,
) {
  const current = await worker.pushManager.getSubscription()
  if (!current || Notification.permission !== 'granted')
    return { active: null, stale: null }
  if (hasOldKey(current, publicKey)) return { active: null, stale: current }
  const known = await subscriptionRequest(
    'PUT',
    { endpoint: current.endpoint },
    '',
  ).then((response) => response.json())
  if (known.active !== true)
    await subscriptionRequest('POST', current.toJSON(), '')
  return { active: current, stale: null }
}

/** Onde o app está aberto: em cada lugar, os avisos se liberam de um jeito. */
export function pushPlace(
  device: { userAgent: string; maxTouchPoints: number },
  installed: boolean,
) {
  if (!installed) return 'browser'
  if (/Android/i.test(device.userAgent)) return 'android-app'
  // o iPad se apresenta como Mac
  return /iPhone|iPad|iPod/.test(device.userAgent) ||
    (/Macintosh/.test(device.userAgent) && device.maxTouchPoints > 1)
    ? 'ios-app'
    : 'browser'
}
