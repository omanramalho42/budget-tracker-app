import { randomUUID } from 'node:crypto'
import { getTranslations } from 'next-intl/server'
import { z } from 'zod'
import { getNotificationUserId } from '@/lib/notifications'
import { prisma } from '@/lib/prisma'
import { getVapidConfig } from '@/lib/push-config'
import { sendToDevice } from '@/lib/push-send'

/** Manda um aviso de teste só para o aparelho que pediu. */
export async function POST(request: Request) {
  const t = await getTranslations('PushApi')
  const userId = await getNotificationUserId()
  if (!userId)
    return Response.json({ error: t('pleaseSignIn') }, { status: 401 })
  const vapid = getVapidConfig()
  if (!vapid)
    return Response.json({ error: t('pushIsntSetUpYet') }, { status: 503 })
  const input = z
    .object({ endpoint: z.string().url().max(2048) })
    .safeParse(await request.json().catch(() => null))
  if (!input.success)
    return Response.json(
      { error: t('invalidPushSubscription') },
      { status: 400 },
    )
  const device = await prisma.webPushSubscription.findFirst({
    where: { userId, endpoint: input.data.endpoint },
  })
  const payload = JSON.stringify({
    // cada teste aparece como um aviso novo, sem ligação com o sino
    tag: `teste-${randomUUID()}`,
    title: t('testTitle'),
    body: t('testBody'),
    url: '/configuracoes#notificacoes',
    icon: '/monny/push/geral.png',
  })
  const sent = device
    ? await sendToDevice(device, payload, vapid, 60)
    : ({ result: 'gone' } as const)
  if (sent.result === 'failed') {
    console.error('Falha no push de teste', sent.reason, device?.id)
    return Response.json({ error: t('providerRefused') }, { status: 502 })
  }
  if (sent.result === 'gone')
    return Response.json({ error: t('deviceGone') }, { status: 410 })
  return new Response(null, { status: 204 })
}
