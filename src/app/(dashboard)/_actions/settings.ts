'use server'

import { getTranslations } from 'next-intl/server'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { auth, clerkClient } from '@clerk/nextjs/server'
import { isAdmin } from '@/lib/admin'
import { getNotificationUserId } from '@/lib/notifications'
import { prisma } from '@/lib/prisma'
import { isAlertLanguage } from '@/lib/alert-languages'
import {
  smsSender,
  userAlertLanguage,
  verifiedNotificationContact,
  whatsappSender,
} from '@/lib/budget-delivery'
import { isMailConfigured } from '@/lib/nodemailer'
import { inngest } from '@/lib/inngest/client'
import { REMINDER_CALL_EVENT } from '@/lib/inngest/reminder-calls'
import { callConfig, canCall } from '@/lib/phone-call'
import { callAccess, callsOpen } from '@/lib/reminder-call'
import { REMINDER_HOURS, REMINDER_TIME_ZONE, todayIn } from '@/lib/reminders'

export async function saveAppearance(input: {
  themeMode: string
  accentColor: string
}) {
  const values = z
    .object({
      themeMode: z.enum(['light', 'dark', 'system']),
      accentColor: z.enum(['purple', 'red', 'green', 'blue', 'orange']),
    })
    .parse(input)
  const userId = await getNotificationUserId()
  if (!userId) throw new Error('Faça login novamente.')
  await prisma.userSettings.update({ where: { userId }, data: values })
  revalidatePath('/configuracoes')
  return values
}

export async function saveDisplayName(input: {
  firstName: string
  lastName: string
}) {
  const t = await getTranslations('SettingsErrors')
  const values = z
    .object({
      firstName: z.string().trim().min(1).max(60),
      lastName: z.string().trim().max(100),
    })
    .parse(input)
  const { userId: clerkUserId } = await auth()
  if (!clerkUserId) throw new Error(t('pleaseSignInAgain'))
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
  const t = await getTranslations('SettingsErrors')
  const { userId } = await auth()
  if (!userId) throw new Error(t('pleaseSignInAgain'))
  const clerk = await clerkClient()
  const user = await clerk.users.getUser(userId)
  const primary = user.emailAddresses.find(
    (address) =>
      address.id === user.primaryEmailAddressId &&
      address.verification?.status === 'verified',
  )
  if (!primary) throw new Error(t('confirmPrimaryEmail'))
  const previous = await prisma.user.findUnique({
    where: { clerkUserId: userId },
    select: { email: true },
  })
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
  const t = await getTranslations('SettingsErrors')
  const userId = await getNotificationUserId()
  if (!userId) throw new Error(t('pleaseSignInAgain'))
  await prisma.budgetNotification.updateMany({
    where: { userId, readAt: null, dismissedAt: null },
    data: { readAt: new Date() },
  })
  revalidatePath('/notificacoes')
}

export async function updateBudgetNotification(
  id: string,
  action: 'read' | 'dismiss',
) {
  const t = await getTranslations('SettingsErrors')
  const userId = await getNotificationUserId()
  if (!userId) throw new Error(t('pleaseSignInAgain'))
  const input = z
    .object({ id: z.string().uuid(), action: z.enum(['read', 'dismiss']) })
    .parse({ id, action })
  const now = new Date()
  await prisma.budgetNotification.updateMany({
    where: { id: input.id, userId, dismissedAt: null },
    data: input.action === 'read' ? { readAt: now } : { dismissedAt: now },
  })
  revalidatePath('/notificacoes')
}

export async function saveDailyExpensePreference(enabled: boolean) {
  const userId = await getNotificationUserId()
  if (!userId) throw new Error('Faça login novamente.')
  const dailyExpensesEnabled = z.boolean().parse(enabled)
  await prisma.budgetNotificationPreference.upsert({
    where: { userId },
    create: { userId, dailyExpensesEnabled },
    update: { dailyExpensesEnabled },
  })
  revalidatePath('/configuracoes')
}

export async function saveNewsEmailPreference(enabled: boolean) {
  const t = await getTranslations('SettingsErrors')
  const on = z.boolean().parse(enabled)
  const { userId: clerkId } = await auth()
  const userId = await getNotificationUserId()
  if (!userId || !clerkId) throw new Error(t('pleaseSignInAgain'))
  if (on) {
    const { email } = await verifiedNotificationContact(clerkId)
    if (!email || !isMailConfigured) throw new Error(t('channelNeedsContact'))
    await prisma.user.update({ where: { id: userId }, data: { email } })
  }
  await prisma.budgetNotificationPreference.upsert({
    where: { userId },
    create: { userId, newsEnabledAt: on ? new Date() : null },
    update: { newsEnabledAt: on ? new Date() : null },
  })
  revalidatePath('/configuracoes')
}

export async function saveHabitAlerts(enabled: boolean) {
  const t = await getTranslations('SettingsErrors')
  const userId = await getNotificationUserId()
  if (!userId) throw new Error(t('pleaseSignInAgain'))
  const habitAlertsEnabled = z.boolean().parse(enabled)
  await prisma.budgetNotificationPreference.upsert({
    where: { userId },
    create: { userId, habitAlertsEnabled },
    update: { habitAlertsEnabled },
  })
  revalidatePath('/configuracoes')
}

/** Quem está ligando ou desligando as ligações, já com a permissão conferida. */
async function callSettingsUser(on: boolean) {
  const t = await getTranslations('SettingsErrors')
  const { userId: clerkId } = await auth()
  const userId = await getNotificationUserId()
  if (!userId || !clerkId) throw new Error(t('pleaseSignInAgain'))
  // desativar funciona sempre, mesmo sem plano ou com a ligação fora do ar
  if (on) {
    const { email, phone } = await verifiedNotificationContact(clerkId)
    const access = await callAccess(userId, email)
    if (!access || !callsOpen(access) || !canCall(phone))
      throw new Error(t('channelNeedsContact'))
  }
  return userId
}

export async function saveReminderCalls(enabled: boolean) {
  const on = z.boolean().parse(enabled)
  const userId = await callSettingsUser(on)
  const callEnabledAt = on ? new Date() : null
  await prisma.budgetNotificationPreference.upsert({
    where: { userId },
    create: { userId, callEnabledAt },
    update: { callEnabledAt },
  })
  revalidatePath('/configuracoes')
}

/** Dias da conversa por telefone, de 0 (domingo) a 6, e a hora. Vazio desativa. */
export async function saveDayCalls(days: number[], hour: number) {
  const nightCallHour = z
    .number()
    .refine((value) => REMINDER_HOURS.includes(value))
    .parse(hour)
  const nightCallDays = Array.from(
    new Set(z.array(z.number().int().min(0).max(6)).max(7).parse(days)),
  ).sort()
  const userId = await callSettingsUser(nightCallDays.length > 0)
  await prisma.budgetNotificationPreference.upsert({
    where: { userId },
    create: { userId, nightCallDays, nightCallHour },
    update: { nightCallDays, nightCallHour },
  })
  revalidatePath('/configuracoes')
}

/** Liga agora para o telefone do próprio admin, para ouvir a voz e ver o custo. */
export async function testCall() {
  const t = await getTranslations('SettingsErrors')
  const [userId, { userId: clerkUserId }, admin] = await Promise.all([
    getNotificationUserId(),
    auth(),
    isAdmin(),
  ])
  if (!userId || !clerkUserId || !callConfig() || !admin)
    throw new Error(t('pleaseSignInAgain'))
  const { phone } = await verifiedNotificationContact(clerkUserId)
  if (!canCall(phone)) throw new Error(t('pleaseSignInAgain'))
  // um toque repetido no mesmo minuto cai na mesma ligação
  const now = new Date()
  const minute = now.toISOString().slice(0, 16)
  const dedupeKey = `test:${userId}:${minute}`
  await inngest.send({
    name: REMINDER_CALL_EVENT,
    data: {
      userId,
      day: todayIn(REMINDER_TIME_ZONE, now),
      dedupeKey,
      test: true,
    },
  })
  return { minute }
}

export async function GetTestCall(minute: string) {
  const format = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/
  if (!format.test(minute)) return null
  const [userId, admin] = await Promise.all([getNotificationUserId(), isAdmin()])
  if (!userId || !admin) return null
  const call = await prisma.reminderCall.findFirst({
    where: { userId, dedupeKey: `test:${userId}:${minute}` },
    select: { createdAt: true, status: true, error: true },
  })
  return call && {
    status: call.status,
    error: call.error,
    at: call.createdAt.toISOString(),
    providerInviteFailed:
      call.error === 'provider_invite_failed' ||
      call.error === 'openai_provider_invite_failed',
  }
}

export async function saveLeadAlerts(enabled: boolean) {
  const t = await getTranslations('SettingsErrors')
  const userId = await getNotificationUserId()
  if (!userId || !(await isAdmin())) throw new Error(t('pleaseSignInAgain'))
  const leadAlertsEnabled = z.boolean().parse(enabled)
  await prisma.budgetNotificationPreference.upsert({
    where: { userId },
    create: { userId, leadAlertsEnabled },
    update: { leadAlertsEnabled },
  })
  revalidatePath('/admin')
}

export async function saveBudgetChannels(input: {
  email: boolean
  sms: boolean
  whatsapp: boolean
  language: string | null
}) {
  const t = await getTranslations('SettingsErrors')
  const { email, sms, whatsapp, language } = z
    .object({
      email: z.boolean(),
      sms: z.boolean(),
      whatsapp: z.boolean(),
      language: z.string().refine(isAlertLanguage).nullable(),
    })
    .parse(input)
  const { userId: clerkId } = await auth()
  const id = await getNotificationUserId()
  if (!id || !clerkId) throw new Error(t('pleaseSignInAgain'))
  if (email || sms || whatsapp) {
    const contact = await verifiedNotificationContact(clerkId)
    if (
      (email && (!contact.email || !isMailConfigured)) ||
      (sms && (!contact.phone || !smsSender())) ||
      (whatsapp &&
        (!contact.whatsapp ||
          !(await whatsappSender(
            language ?? (await userAlertLanguage(id)).appLanguage,
          ))))
    ) {
      throw new Error(t('channelNeedsContact'))
    }
  }
  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id },
      data: { messageLanguage: language },
    })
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
  revalidatePath('/admin')
}
