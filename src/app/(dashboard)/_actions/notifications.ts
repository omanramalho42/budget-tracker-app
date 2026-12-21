'use server'

import { redirect } from 'next/navigation'
import { z } from 'zod'

import { currentUser } from '@clerk/nextjs/server'

import { prisma } from '@/lib/prisma'
import {
  availableChannels,
  vapidPublicKey,
  verifiedPhone,
} from '@/lib/notifications/channels'
import {
  NotificationPreferenceSchema,
  NotificationPreferenceSchemaType,
  PushSubscriptionSchema,
  PushSubscriptionSchemaType,
} from '@/schema/budgets'

async function getUserDb() {
  const user = await currentUser()
  if (!user) redirect('/sign-in')

  const userDb = await prisma.user.findFirst({
    where: { clerkUserId: user.id },
    select: { id: true, email: true },
  })
  if (!userDb) throw new Error('Usuário não encontrado')
  return userDb
}

const ids = z.array(z.string().uuid()).min(1).max(500)

export async function GetNotifications() {
  const userDb = await getUserDb()
  const notifications = await prisma.notification.findMany({
    where: { userId: userDb.id, deletedAt: null },
    orderBy: { createdAt: 'desc' },
    take: 100,
    select: {
      id: true,
      createdAt: true,
      kind: true,
      title: true,
      body: true,
      url: true,
      readAt: true,
    },
  })
  return notifications.map((n) => ({
    ...n,
    createdAt: n.createdAt.toISOString(),
    readAt: n.readAt?.toISOString() ?? null,
  }))
}

export type NotificationRow = Awaited<
  ReturnType<typeof GetNotifications>
>[number]

export async function GetUnreadNotificationCount() {
  const userDb = await getUserDb()
  return prisma.notification.count({
    where: { userId: userDb.id, deletedAt: null, readAt: null },
  })
}

export async function MarkNotificationsRead(notificationIds: string[]) {
  const userDb = await getUserDb()
  await prisma.notification.updateMany({
    where: {
      id: { in: ids.parse(notificationIds) },
      userId: userDb.id,
      readAt: null,
    },
    data: { readAt: new Date() },
  })
  return { ok: true }
}

export async function MarkAllNotificationsRead() {
  const userDb = await getUserDb()
  await prisma.notification.updateMany({
    where: { userId: userDb.id, deletedAt: null, readAt: null },
    data: { readAt: new Date() },
  })
  return { ok: true }
}

/**
 * Apaga da lista. A linha fica guardada (sem conteúdo visível) para que o
 * mesmo aviso não volte a ser criado no mês.
 */
export async function DeleteNotifications(notificationIds: string[]) {
  const userDb = await getUserDb()
  const now = new Date()
  await prisma.notification.updateMany({
    where: { id: { in: ids.parse(notificationIds) }, userId: userDb.id },
    data: { deletedAt: now, readAt: now },
  })
  return { ok: true }
}

export async function DeleteReadNotifications() {
  const userDb = await getUserDb()
  await prisma.notification.updateMany({
    where: { userId: userDb.id, deletedAt: null, readAt: { not: null } },
    data: { deletedAt: new Date() },
  })
  return { ok: true }
}

export async function GetNotificationSettings() {
  const userDb = await getUserDb()
  const [prefs, phone, devices] = await Promise.all([
    prisma.notificationPreference.findUnique({ where: { userId: userDb.id } }),
    verifiedPhone(userDb.id),
    prisma.pushSubscription.count({ where: { userId: userDb.id } }),
  ])
  return {
    preferences: {
      webPush: prefs?.webPush ?? true,
      email: prefs?.email ?? false,
      sms: prefs?.sms ?? false,
      whatsapp: prefs?.whatsapp ?? false,
    },
    available: availableChannels(),
    vapidPublicKey: vapidPublicKey(),
    email: userDb.email,
    phone: phone?.replace(/^whatsapp:/, '') ?? null,
    devices,
  }
}

export type NotificationSettings = Awaited<
  ReturnType<typeof GetNotificationSettings>
>

export async function SaveNotificationPreferences(
  form: NotificationPreferenceSchemaType,
) {
  const data = NotificationPreferenceSchema.parse(form)
  const userDb = await getUserDb()
  await prisma.notificationPreference.upsert({
    where: { userId: userDb.id },
    create: { userId: userDb.id, ...data },
    update: data,
  })
  return GetNotificationSettings()
}

/**
 * Guarda a inscrição de push deste aparelho. O endpoint é único: o mesmo
 * navegador inscrito de novo atualiza a linha em vez de duplicar, e passa a
 * pertencer à conta logada nele.
 */
export async function SavePushSubscription(form: PushSubscriptionSchemaType) {
  const data = PushSubscriptionSchema.parse(form)
  const userDb = await getUserDb()
  await prisma.pushSubscription.upsert({
    where: { endpoint: data.endpoint },
    create: {
      userId: userDb.id,
      endpoint: data.endpoint,
      p256dh: data.keys.p256dh,
      auth: data.keys.auth,
      userAgent: data.userAgent ?? null,
    },
    update: {
      userId: userDb.id,
      p256dh: data.keys.p256dh,
      auth: data.keys.auth,
      userAgent: data.userAgent ?? null,
    },
  })
  await prisma.notificationPreference.upsert({
    where: { userId: userDb.id },
    create: { userId: userDb.id, webPush: true },
    update: { webPush: true },
  })
  return { ok: true }
}

export async function RemovePushSubscription(endpoint: string) {
  const userDb = await getUserDb()
  await prisma.pushSubscription.deleteMany({
    where: {
      endpoint: z.string().max(2048).parse(endpoint),
      userId: userDb.id,
    },
  })
  return { ok: true }
}
