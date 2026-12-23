import { getTranslations } from 'next-intl/server'
import { z } from 'zod'
import { Prisma } from '@prisma/client'
import { getNotificationUserId } from '@/lib/notifications'
import { getVapidConfig, isPushEndpoint } from '@/lib/push-config'
import { prisma } from '@/lib/prisma'

const endpoint = z.string().url().max(2048).refine(isPushEndpoint)
const subscription = z.object({
  endpoint,
  keys: z.object({
    p256dh: z.string().regex(/^[A-Za-z0-9_-]{87}$/),
    auth: z.string().regex(/^[A-Za-z0-9_-]{22}$/),
  }),
})

async function json(request: Request) {
  if (
    !request.headers
      .get('content-type')
      ?.toLowerCase()
      .startsWith('application/json')
  )
    return null
  return request.json().catch(() => null)
}

export async function PUT(request: Request) {
  const t = await getTranslations('PushApi')
  const userId = await getNotificationUserId()
  if (!userId) return Response.json({ error: t('pleaseSignIn') }, { status: 401 })
  const input = z.object({ endpoint }).safeParse(await json(request))
  if (!input.success) return Response.json({ active: false })
  const active = await prisma.webPushSubscription.findFirst({
    where: { userId, endpoint: input.data.endpoint },
    select: { id: true },
  })
  return Response.json({ active: Boolean(active) })
}

export async function POST(request: Request) {
  const t = await getTranslations('PushApi')
  const userId = await getNotificationUserId()
  if (!userId) return Response.json({ error: t('pleaseSignIn') }, { status: 401 })
  if (!getVapidConfig())
    return Response.json(
      { error: t('pushIsntSetUpYet') },
      { status: 503 },
    )
  const input = subscription.safeParse(await json(request))
  if (!input.success)
    return Response.json(
      { error: t('invalidPushSubscriptionOrIncompatibleProvider') },
      { status: 400 },
    )
  const { endpoint: url, keys } = input.data
  try {
    await prisma.webPushSubscription.upsert({
      where: { endpoint: url },
      create: { userId, endpoint: url, ...keys },
      update: { userId, ...keys, createdAt: new Date() },
    })
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2021'
    ) {
      return Response.json(
        {
          error:
            t('theBrowserGrantedPermissionButThe'),
        },
        { status: 503 },
      )
    }
    throw error
  }
  return new Response(null, { status: 204 })
}

export async function DELETE(request: Request) {
  const t = await getTranslations('PushApi')
  const userId = await getNotificationUserId()
  if (!userId) return Response.json({ error: t('pleaseSignIn') }, { status: 401 })
  const input = z.object({ endpoint }).safeParse(await json(request))
  if (!input.success)
    return Response.json({ error: t('invalidPushSubscription') }, { status: 400 })
  await prisma.webPushSubscription.deleteMany({
    where: { userId, endpoint: input.data.endpoint },
  })
  return new Response(null, { status: 204 })
}
