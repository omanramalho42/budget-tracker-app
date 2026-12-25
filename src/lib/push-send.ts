import 'server-only'
import { sendNotification } from 'web-push'
import { prisma } from '@/lib/prisma'
import { isPushEndpoint, type getVapidConfig } from '@/lib/push-config'

type Device = { id: string; endpoint: string; p256dh: string; auth: string }

/**
 * Entrega um aviso a um aparelho e apaga o que não existe mais. Devolve o
 * resultado em vez de lançar, para um aparelho não atrapalhar os outros.
 */
export async function sendToDevice(
  device: Device,
  payload: string,
  vapidDetails: NonNullable<ReturnType<typeof getVapidConfig>>,
  ttlSeconds: number,
): Promise<{ result: 'sent' | 'gone' } | { result: 'failed'; reason: string }> {
  if (!isPushEndpoint(device.endpoint)) return { result: 'gone' }
  try {
    await sendNotification(
      {
        endpoint: device.endpoint,
        keys: { p256dh: device.p256dh, auth: device.auth },
      },
      payload,
      // sem urgência, o Android parado no bolso segura o aviso
      { vapidDetails, TTL: ttlSeconds, urgency: 'high', timeout: 8000 },
    )
    return { result: 'sent' }
  } catch (error) {
    const { statusCode: status, body = '' } = error as {
      statusCode?: number
      body?: string
    }
    // inscrito com outra chave VAPID: nunca mais recebe, e o app pede para ativar
    // de novo. Os outros 401 e 403 podem ser configuração nossa, e não apagam.
    const otherKey =
      (status === 401 || status === 403) &&
      /do not correspond|mismatch/i.test(body)
    if (status !== 404 && status !== 410 && !otherKey)
      return {
        result: 'failed',
        // sem resposta HTTP, a causa é a rede ou a configuração VAPID
        reason: status
          ? `HTTP ${status} ${body.slice(0, 200)}`.trim()
          : error instanceof Error
            ? error.message
            : 'erro desconhecido',
      }
    await prisma.webPushSubscription.deleteMany({ where: { id: device.id } })
    return { result: 'gone' }
  }
}
