import 'server-only'
import { clerkClient } from '@clerk/nextjs/server'
import { Prisma } from '@prisma/client'
import twilio from 'twilio'
import { sendNotification } from 'web-push'
import { prisma } from '@/lib/prisma'
import { getVapidConfig, isPushEndpoint } from '@/lib/push-config'
import { isMailConfigured, mailSender, transporter } from '@/lib/nodemailer'
import { getWhatsAppConfig } from '@/lib/twilio-whatsapp'

export function whatsappSender() {
  const contentSid = process.env.TWILIO_CONTENT_SID_BUDGET_ALERT
  if (!contentSid || !/^HX[a-f0-9]{32}$/i.test(contentSid)) return null
  try {
    return { ...getWhatsAppConfig(), contentSid }
  } catch {
    return null
  }
}

export function smsSender() {
  const {
    TWILIO_ACCOUNT_SID: sid,
    TWILIO_AUTH_TOKEN: token,
    TWILIO_SMS_FROM: from,
    TWILIO_MESSAGING_SERVICE_SID: messagingServiceSid,
  } = process.env
  if (!sid || !token) return null
  if (messagingServiceSid && /^MG[a-f0-9]{32}$/i.test(messagingServiceSid))
    return { sid, token, sender: { messagingServiceSid } }
  if (from && /^\+[1-9]\d{6,14}$/.test(from))
    return { sid, token, sender: { from } }
  return null
}

export async function verifiedNotificationContact(clerkId: string) {
  const clerk = await clerkClient()
  const [user, link] = await Promise.all([
    clerk.users.getUser(clerkId),
    prisma.user.findUnique({
      where: { clerkUserId: clerkId },
      select: { whatsappNumber: true, whatsappLinkedAt: true },
    }),
  ])
  const email = user.emailAddresses.find(
    (item) =>
      item.id === user.primaryEmailAddressId &&
      item.verification?.status === 'verified',
  )
  const phone = user.phoneNumbers.find(
    (item) =>
      item.id === user.primaryPhoneNumberId &&
      item.verification?.status === 'verified',
  )
  const linkedPhone =
    link?.whatsappLinkedAt &&
    link.whatsappNumber?.match(/^whatsapp:(\+[1-9]\d{6,14})$/)?.[1]
  return {
    email: email?.emailAddress,
    phone: phone?.phoneNumber ?? (linkedPhone || undefined),
    whatsapp: linkedPhone ? `whatsapp:${linkedPhone}` : undefined,
  }
}

export async function storedChannelPreferences(userId: string) {
  try {
    return await prisma.budgetNotificationPreference.findUnique({
      where: { userId },
    })
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2021'
    )
      return null
    throw error
  }
}

export const channels = ['push', 'email', 'sms', 'whatsapp'] as const
type Channel = (typeof channels)[number]
const processedFields = {
  push: 'pushProcessedAt',
  email: 'emailProcessedAt',
  sms: 'smsProcessedAt',
  whatsapp: 'whatsappProcessedAt',
} as const

export async function deliverBudgetChannel(id: string, channel: Channel) {
  const field = processedFields[channel]
  const notice = await prisma.budgetNotification.findFirst({
    where: { id, dismissedAt: null, [field]: null },
    select: {
      userId: true,
      createdAt: true,
      dedupeKey: true,
      title: true,
      user: { select: { clerkUserId: true } },
    },
  })
  if (!notice || Date.now() - notice.createdAt.getTime() > 86_400_000) return
  const dailySummary = notice.dedupeKey.startsWith('daily-expenses:')
  if (dailySummary && !(await storedChannelPreferences(notice.userId))?.dailyExpensesEnabled) {
    await prisma.budgetNotification.updateMany({
      where: { id, [field]: null },
      data: { [field]: new Date() },
    })
    return
  }
  const noticeTitle = dailySummary ? notice.title : 'Aviso de orçamento'
  const genericMessage = dailySummary
    ? 'Budget Tracker: seu resumo diário está disponível. Abra o app para ver os detalhes.'
    : 'Budget Tracker: você tem um novo alerta de orçamento. Abra o app para ver os detalhes.'
  if (channel === 'push') {
    const vapidDetails = getVapidConfig()
    if (!vapidDetails) return
    const devices = await prisma.webPushSubscription.findMany({
      where: { userId: notice.userId, createdAt: { lte: notice.createdAt } },
    })
    // Um aparelho com falha não pode fazer a etapa ser repetida para todos:
    // quem já recebeu receberia o aviso de novo. Só repetimos se nenhum
    // aparelho recebeu.
    let delivered = 0
    let failure: string | null = null
    await Promise.all(
      devices.map(async (device) => {
        if (!isPushEndpoint(device.endpoint)) return
        try {
          await sendNotification(
            {
              endpoint: device.endpoint,
              keys: { p256dh: device.p256dh, auth: device.auth },
            },
            JSON.stringify({ id }),
            { vapidDetails, TTL: 3600, timeout: 8000 },
          )
          delivered++
        } catch (error) {
          const status = (error as { statusCode?: number }).statusCode
          if (status !== 404 && status !== 410) {
            failure = `Falha no provedor de Web Push (HTTP ${status ?? 'indisponível'})`
            console.error(failure, device.id)
            return
          }
          await prisma.webPushSubscription.deleteMany({
            where: { id: device.id, userId: notice.userId },
          })
        }
      }),
    )
    if (failure && delivered === 0) throw new Error(failure)
  } else {
    const preferences = await storedChannelPreferences(notice.userId)
    const enabledAt = channel === 'email'
      ? preferences?.emailEnabledAt
      : channel === 'sms' ? preferences?.smsEnabledAt : preferences?.whatsappEnabledAt
    if (enabledAt && enabledAt <= notice.createdAt) {
      const destination = await verifiedNotificationContact(
        notice.user.clerkUserId,
      )
      try {
        if (channel === 'email' && isMailConfigured && destination.email) {
          await transporter.sendMail({
            from: mailSender,
            to: destination.email,
            subject: noticeTitle,
            text: genericMessage,
          })
        }
        const sms = channel === 'sms' ? smsSender() : null
        if (sms && destination.phone) {
          await twilio(sms.sid, sms.token, { timeout: 8000 }).messages.create({
            ...sms.sender,
            to: destination.phone,
            body: genericMessage,
          })
        }
        const whatsapp = channel === 'whatsapp' ? whatsappSender() : null
        if (whatsapp && destination.whatsapp) {
          await twilio(whatsapp.accountSid, whatsapp.authToken, { timeout: 8000 }).messages.create({
            from: whatsapp.from,
            to: destination.whatsapp,
            contentSid: whatsapp.contentSid,
            contentVariables: JSON.stringify({ '1': noticeTitle, '2': genericMessage }),
          })
        }
      } catch {
        throw new Error(
          `O provedor do canal ${channel} não aceitou o aviso.`,
        )
      }
    }
  }
  await prisma.budgetNotification.updateMany({
    where: { id, [field]: null },
    data: { [field]: new Date() },
  })
}
