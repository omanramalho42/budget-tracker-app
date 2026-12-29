import 'server-only'
import { clerkClient } from '@clerk/nextjs/server'
import { Prisma } from '@prisma/client'
import twilio from 'twilio'
import { LANGUAGES } from '@/i18n/config'
import { savedRegion } from '@/i18n/region'
import {
  ALERT_LANGUAGES,
  alertLanguageFor,
  alertText,
  creditsRenewedText,
  dailySummaryText,
  isAlertLanguage,
  type AlertLanguage,
} from '@/lib/alert-languages'
import {
  alertTemplateName,
  chooseAlertTemplate,
  listTemplates,
  type AlertTemplate,
  type TwilioCredentials,
} from '@/lib/alert-templates'
import { dialable } from '@/lib/lead-gifts'
import { debtorTemplateNames } from '@/lib/debtor-messages'
import { LEAD_NOTICE } from '@/lib/lead-notice'
import {
  chooseNoticeTemplate,
  NOTICE_TEMPLATE_NAMES,
  noticeText,
  parseNoticeData,
} from '@/lib/notices'
import { prisma } from '@/lib/prisma'
import { countUnreadNotifications } from '@/lib/notifications'
import { pushNotice, pushTtl } from '@/lib/push-notices'
import { getVapidConfig } from '@/lib/push-config'
import { sendToDevice } from '@/lib/push-send'
import { isMailConfigured, mailSender, transporter } from '@/lib/nodemailer'
import { budgetEmail } from '@/lib/budget-email'
import { emailUnsubscribeUrl } from '@/lib/email-unsubscribe'
import { getWhatsAppConfig } from '@/lib/twilio-whatsapp'

// A aprovação da Meta demora horas, então basta reler de tempos em tempos
const TEMPLATES_TTL = 10 * 60_000
// os de orçamento ficam pelo idioma; os outros, pelo nome
const TEMPLATE_KEYS = new Map<string, string>([
  ...ALERT_LANGUAGES.map(
    (language) => [alertTemplateName(language), language] as const,
  ),
  ...[...NOTICE_TEMPLATE_NAMES, ...LANGUAGES.flatMap(debtorTemplateNames)].map(
    (name) => [name, name] as const,
  ),
])
let templatesCache:
  | { at: number; templates: Map<string, AlertTemplate> }
  | undefined

export async function approvedTemplates(config: TwilioCredentials) {
  if (templatesCache && Date.now() - templatesCache.at < TEMPLATES_TTL)
    return templatesCache.templates
  try {
    const templates = await listTemplates(config, TEMPLATE_KEYS)
    templatesCache = { at: Date.now(), templates }
    return templates
  } catch (error) {
    // sem resposta da Twilio, vale a última lista ou o template geral
    console.error('Falha ao listar os templates de aviso', error)
    return templatesCache?.templates ?? new Map<string, AlertTemplate>()
  }
}

/**
 * Remetente e template do WhatsApp, ou nulo se não houver nenhum. `notice` é um
 * lembrete ou resumo, que tem template próprio.
 */
export async function whatsappSender(
  language: AlertLanguage,
  summary?: { title: string; message: string },
  notice?: ReturnType<typeof noticeText>,
) {
  const generalSid = process.env.TWILIO_CONTENT_SID_BUDGET_ALERT
  let config
  try {
    config = getWhatsAppConfig()
  } catch {
    return null
  }
  const templates = await approvedTemplates(config)
  const general =
    generalSid && /^HX[a-f0-9]{32}$/i.test(generalSid) ? generalSid : undefined
  const template = notice
    ? chooseNoticeTemplate(templates, notice, general)
    : chooseAlertTemplate(templates, language, general, summary)
  return template && { ...config, template }
}

/** Idioma dos avisos de uma pessoa: o escolhido ou o do app. */
export async function userAlertLanguage(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      messageLanguage: true,
      settings: { select: { language: true, country: true } },
    },
  })
  const appLanguage = alertLanguageFor(
    savedRegion(user?.settings ?? { language: null, country: null }),
  )
  const chosen = isAlertLanguage(user?.messageLanguage)
    ? user.messageLanguage
    : null
  return { chosen, appLanguage, language: chosen ?? appLanguage }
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
    phone:
      phone?.phoneNumber ?? (linkedPhone ? dialable(linkedPhone) : undefined),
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
      // num preview, a tabela ou a coluna nova só chega com a produção
      ['P2021', 'P2022'].includes(error.code)
    )
      return null
    throw error
  }
}

/** O aviso leva o email do lead: só vai para quem ainda é admin e o quer. */
async function wantsLeadNotices(userId: string, clerkId: string) {
  const preferences = await storedChannelPreferences(userId)
  if (preferences?.leadAlertsEnabled === false) return false
  const { email } = await verifiedNotificationContact(clerkId)
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  return Boolean(adminEmail) && email?.toLowerCase() === adminEmail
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
      data: true,
      title: true,
      message: true,
      user: { select: { clerkUserId: true } },
    },
  })
  if (!notice || Date.now() - notice.createdAt.getTime() > 86_400_000) return
  const dailySummary = notice.dedupeKey.startsWith('daily-expenses:')
  if (
    dailySummary &&
    !(await storedChannelPreferences(notice.userId))?.dailyExpensesEnabled
  ) {
    await prisma.budgetNotification.updateMany({
      where: { id, [field]: null },
      data: { [field]: new Date() },
    })
    return
  }
  const isLead = notice.dedupeKey.startsWith(LEAD_NOTICE)
  if (
    isLead &&
    !(await wantsLeadNotices(notice.userId, notice.user.clerkUserId))
  ) {
    await prisma.budgetNotification.updateMany({
      where: { id, [field]: null },
      data: { [field]: new Date() },
    })
    return
  }
  const creditsRenewed = notice.dedupeKey.startsWith('credits-renewed:')
  // o aviso de lead já nasce no idioma do admin e só vai para os contatos dele
  const lead = isLead && {
    title: notice.title,
    text: notice.message,
    message: `Budget Tracker: ${notice.message}`,
  }
  const ownText = lead
    ? () => lead
    : dailySummary
      ? dailySummaryText
      : creditsRenewed
        ? creditsRenewedText
        : null
  const textFor = ownText ?? alertText
  // lembretes e resumos guardam os valores e são escritos no idioma dos avisos
  const data = parseNoticeData(notice.data)
  if (channel === 'push') {
    const vapidDetails = getVapidConfig()
    if (!vapidDetails) return
    const devices = await prisma.webPushSubscription.findMany({
      where: { userId: notice.userId, createdAt: { lte: notice.createdAt } },
    })
    // Um aparelho com falha não pode fazer a etapa ser repetida para todos:
    // quem já recebeu receberia o aviso de novo. Só repetimos se nenhum
    // aparelho recebeu.
    const { language } = await userAlertLanguage(notice.userId)
    const general = textFor(language)
    const own = data && noticeText(data, language)
    const title = own?.title ?? general.title
    const body = own?.text ?? general.text
    const payload = JSON.stringify({
      id,
      ...pushNotice(notice.dedupeKey, language, { title, body }, id),
      ...(lead && { url: '/admin#leads' }),
      unread: await countUnreadNotifications(notice.userId),
    })
    const ttl = pushTtl(notice.dedupeKey)
    let delivered = 0
    let failure: string | null = null
    await Promise.all(
      devices.map(async (device) => {
        const sent = await sendToDevice(device, payload, vapidDetails, ttl)
        if (sent.result === 'sent') delivered++
        if (sent.result === 'failed') {
          failure = `Falha no provedor de Web Push (${sent.reason})`
          console.error(failure, device.id)
        }
      }),
    )
    if (failure && delivered === 0) throw new Error(failure)
  } else {
    const preferences = await storedChannelPreferences(notice.userId)
    const enabledAt =
      channel === 'email'
        ? preferences?.emailEnabledAt
        : channel === 'sms'
          ? preferences?.smsEnabledAt
          : preferences?.whatsappEnabledAt
    if (enabledAt && enabledAt <= notice.createdAt) {
      const destination = await verifiedNotificationContact(
        notice.user.clerkUserId,
      )
      const { language } = await userAlertLanguage(notice.userId)
      const detailed = data ? noticeText(data, language) : undefined
      const { title, message } = detailed ?? textFor(language)
      try {
        if (channel === 'email' && isMailConfigured && destination.email) {
          const stop = emailUnsubscribeUrl(notice.userId, 'alerts', enabledAt)
          const content = budgetEmail({
            title,
            message,
            data: data ?? null,
            language,
            unsubscribeUrl: stop,
          })
          await transporter.sendMail({
            from: `"Budget Tracker" <${mailSender}>`,
            to: destination.email,
            subject: title,
            ...content,
            headers: {
              'List-Unsubscribe': `<${stop}>`,
              'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
            },
          })
        }
        const sms = channel === 'sms' ? smsSender() : null
        if (sms && destination.phone) {
          await twilio(sms.sid, sms.token, { timeout: 8000 }).messages.create({
            ...sms.sender,
            to: destination.phone,
            body: message,
          })
        }
        const whatsapp =
          channel === 'whatsapp'
            ? await whatsappSender(language, ownText?.(language), detailed)
            : null
        // sem o template geral, o aviso falaria de orçamento, um assunto errado
        const wrongText =
          !detailed && ownText && !whatsapp?.template.contentVariables
        if (whatsapp && destination.whatsapp && !wrongText) {
          await twilio(whatsapp.accountSid, whatsapp.authToken, {
            timeout: 8000,
          }).messages.create({
            from: whatsapp.from,
            to: destination.whatsapp,
            ...whatsapp.template,
          })
        }
      } catch (error) {
        // Número ou template recusado pela Twilio não muda ao repetir. O aviso
        // sai da fila, senão seria enviado de novo a cada 5 minutos por um dia.
        if (!(error instanceof twilio.RestException && error.status === 400))
          throw new Error(`O provedor do canal ${channel} não aceitou o aviso.`)
        console.error(
          `A Twilio recusou o aviso por ${channel} (código ${error.code})`,
          id,
        )
      }
    }
  }
  await prisma.budgetNotification.updateMany({
    where: { id, [field]: null },
    data: { [field]: new Date() },
  })
}
