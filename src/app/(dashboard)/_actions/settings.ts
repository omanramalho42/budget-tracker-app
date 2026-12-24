'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { auth, clerkClient } from '@clerk/nextjs/server'
import { getNotificationUserId } from '@/lib/notifications'
import { prisma } from '@/lib/prisma'

export async function saveAppearance(input: { themeMode: string; accentColor: string }) {
  const values = z.object({
    themeMode: z.enum(['light', 'dark', 'system']),
    accentColor: z.enum(['purple', 'red', 'green', 'blue', 'orange']),
  }).parse(input)
  const userId = await getNotificationUserId()
  if (!userId) throw new Error('Faça login novamente.')
  await prisma.userSettings.update({ where: { userId }, data: values })
  revalidatePath('/configuracoes')
  return values
}
import { smsSender, verifiedNotificationContact, whatsappSender } from '@/lib/budget-delivery'
import { isMailConfigured } from '@/lib/nodemailer'

export async function saveDisplayName(input: {
  firstName: string
  lastName: string
}) {
  const values = z
    .object({
      firstName: z.string().trim().min(1).max(60),
      lastName: z.string().trim().max(100),
    })
    .parse(input)
  const { userId: clerkUserId } = await auth()
  if (!clerkUserId) throw new Error('Faça login novamente.')
  const clerk = await clerkClient()
  const user = await clerk.users.updateUser(clerkUserId, {
    firstName: values.firstName,
    lastName: values.lastName,
  })
  await prisma.user.update({
    where: { clerkUserId },
    data: { firstName: user.firstName, lastName: user.lastName },
  })
  revalidatePath('/configuracoes')
  revalidatePath('/')
}

export async function syncVerifiedPrimaryEmail() {
  const { userId } = await auth()
  if (!userId) throw new Error('Faça login novamente.')
  const clerk = await clerkClient()
  const user = await clerk.users.getUser(userId)
  const primary = user.emailAddresses.find(
    (address) => address.id === user.primaryEmailAddressId && address.verification?.status === 'verified',
  )
  if (!primary) throw new Error('Confirme o e-mail principal.')
  const previous = await prisma.user.findUnique({ where: { clerkUserId: userId }, select: { email: true } })
  await prisma.user.update({
    where: { clerkUserId: userId },
    data: { email: primary.emailAddress },
  })
  if (previous?.email.endsWith('@pending.budget-tracker.invalid')) {
    const { sendWelcomeForNewUser } = await import('@/lib/welcome-email')
    await sendWelcomeForNewUser(primary.emailAddress, user.firstName ?? '')
  }
  revalidatePath('/configuracoes')
}

export async function readBudgetNotifications() {
  const userId = await getNotificationUserId()
  if (!userId) throw new Error('Faça login novamente.')
  await prisma.budgetNotification.updateMany({
    where: { userId, readAt: null, dismissedAt: null },
    data: { readAt: new Date() },
  })
  revalidatePath('/notificacoes')
}

export async function updateBudgetNotification(id: string, action: 'read' | 'dismiss') {
  const userId = await getNotificationUserId()
  if (!userId) throw new Error('Faça login novamente.')
  const input = z.object({ id: z.string().uuid(), action: z.enum(['read', 'dismiss']) }).parse({ id, action })
  const now = new Date()
  await prisma.budgetNotification.updateMany({
    where: { id: input.id, userId, dismissedAt: null },
    data: input.action === 'read' ? { readAt: now } : { dismissedAt: now },
  })
  revalidatePath('/notificacoes')
}

export async function saveBudgetChannels(input: {
  email: boolean
  sms: boolean
  whatsapp: boolean
}) {
  const { email, sms, whatsapp } = z
    .object({ email: z.boolean(), sms: z.boolean(), whatsapp: z.boolean() })
    .parse(input)
  const { userId: clerkId } = await auth()
  const id = await getNotificationUserId()
  if (!id || !clerkId) throw new Error('Faça login novamente.')
  if (email || sms || whatsapp) {
    const contact = await verifiedNotificationContact(clerkId)
    if (
      (email && (!contact.email || !isMailConfigured)) ||
      (sms && (!contact.phone || !smsSender())) ||
      (whatsapp && (!contact.whatsapp || !whatsappSender()))
    ) {
      throw new Error(
        'O canal solicitado precisa de um contato verificado e de um provedor configurado.',
      )
    }
  }
  await prisma.$transaction(async (tx) => {
    const existing = await tx.budgetNotificationPreference.findUnique({
      where: { userId: id },
    })
    const now = new Date()
    const values = {
      emailEnabledAt: email ? (existing?.emailEnabledAt ?? now) : null,
      smsEnabledAt: sms ? (existing?.smsEnabledAt ?? now) : null,
      whatsappEnabledAt: whatsapp ? (existing?.whatsappEnabledAt ?? now) : null,
    }
    await tx.budgetNotificationPreference.upsert({
      where: { userId: id },
      create: { userId: id, ...values },
      update: values,
    })
  })
  revalidatePath('/configuracoes')
}
