import 'server-only'
import twilio from 'twilio'
import webpush from 'web-push'

import { prisma } from '@/lib/prisma'
import { isMailConfigured, mailSender, transporter } from '@/lib/nodemailer'
import {
  fixedSendersFor,
  getWhatsAppConfig,
  sendWhatsAppMessage,
} from '@/lib/twilio-whatsapp'

export const externalChannels = [
  'web_push',
  'email',
  'sms',
  'whatsapp',
] as const
export type ExternalChannel = (typeof externalChannels)[number]

type NotificationRow = {
  id: string
  userId: string
  title: string
  body: string
  url: string | null
}

/** Chave pública VAPID, usada pelo navegador ao se inscrever. */
export function vapidPublicKey() {
  return process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || null
}

function configureWebPush() {
  const publicKey = vapidPublicKey()
  const privateKey = process.env.VAPID_PRIVATE_KEY
  if (!publicKey || !privateKey) return false
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || `mailto:${mailSender || 'admin@example.com'}`,
    publicKey,
    privateKey,
  )
  return true
}

function isSmsConfigured() {
  const { TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_SMS_FROM } = process.env
  return Boolean(TWILIO_ACCOUNT_SID && TWILIO_AUTH_TOKEN && TWILIO_SMS_FROM)
}

function isWhatsAppConfigured() {
  try {
    getWhatsAppConfig()
    return true
  } catch {
    return false
  }
}

/** Quais canais externos este servidor consegue usar. */
export function availableChannels(): Record<ExternalChannel, boolean> {
  return {
    web_push: Boolean(vapidPublicKey() && process.env.VAPID_PRIVATE_KEY),
    email: isMailConfigured,
    sms: isSmsConfigured(),
    whatsapp: isWhatsAppConfigured(),
  }
}

/**
 * Número verificado do usuário (whatsapp:+55...). Só usamos o número que ele
 * provou controlar ao vincular o WhatsApp, nunca um número digitado.
 */
export async function verifiedPhone(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { whatsappNumber: true },
  })
  return user?.whatsappNumber ?? fixedSendersFor(userId)[0] ?? null
}

function absoluteUrl(path: string | null) {
  const base = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, '')
  if (!path) return base || null
  return base ? `${base}${path}` : null
}

function escapeHtml(text: string) {
  return text.replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ]!,
  )
}

async function sendWebPush(notification: NotificationRow) {
  if (!configureWebPush()) return 'skipped' as const
  const subscriptions = await prisma.pushSubscription.findMany({
    where: { userId: notification.userId },
  })
  if (subscriptions.length === 0) return 'skipped' as const

  // a mesma tag em todos os aparelhos: um aparelho nunca mostra o aviso duas
  // vezes, mesmo que o navegador entregue o push repetido
  const payload = JSON.stringify({
    id: notification.id,
    title: notification.title,
    body: notification.body,
    url: notification.url || '/notificacoes',
    tag: `notification-${notification.id}`,
  })

  await Promise.all(
    subscriptions.map(async (subscription) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: subscription.endpoint,
            keys: { p256dh: subscription.p256dh, auth: subscription.auth },
          },
          payload,
          {
            TTL: 24 * 60 * 60,
            urgency: 'high',
            topic: notification.id.slice(0, 32).replace(/-/g, ''),
          },
        )
      } catch (error) {
        const status = (error as { statusCode?: number })?.statusCode
        // inscrição revogada ou expirada: o aparelho não recebe mais
        if (status === 404 || status === 410) {
          await prisma.pushSubscription.deleteMany({
            where: { id: subscription.id },
          })
          return
        }
        // não tentamos de novo para não duplicar nos aparelhos que receberam
        console.error('Falha no web push', status, subscription.id)
      }
    }),
  )
  return 'sent' as const
}

async function sendEmail(notification: NotificationRow) {
  if (!isMailConfigured) return 'skipped' as const
  const user = await prisma.user.findUnique({
    where: { id: notification.userId },
    select: { email: true, firstName: true },
  })
  if (!user?.email) return 'skipped' as const

  const link = absoluteUrl(notification.url || '/notificacoes')
  await transporter.sendMail({
    from: `"Budget Tracker" <${mailSender}>`,
    to: user.email,
    subject: notification.title,
    text: `${notification.body}${link ? `\n\n${link}` : ''}`,
    html: `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#111">
<h2 style="margin:0 0 12px">${escapeHtml(notification.title)}</h2>
<p style="margin:0 0 16px">${escapeHtml(notification.body)}</p>
${link ? `<p><a href="${escapeHtml(link)}" style="color:#7c3aed">Abrir no Budget Tracker</a></p>` : ''}
<p style="color:#777;font-size:12px">Você recebe este e-mail porque ativou os avisos por e-mail em Notificações.</p>
</div>`,
  })
  return 'sent' as const
}

async function sendSms(notification: NotificationRow) {
  if (!isSmsConfigured()) return 'skipped' as const
  const phone = await verifiedPhone(notification.userId)
  if (!phone) return 'skipped' as const
  await twilio(
    process.env.TWILIO_ACCOUNT_SID,
    process.env.TWILIO_AUTH_TOKEN,
  ).messages.create({
    from: process.env.TWILIO_SMS_FROM,
    to: phone.replace(/^whatsapp:/, ''),
    body: `${notification.title}: ${notification.body}`,
  })
  return 'sent' as const
}

async function sendWhatsApp(notification: NotificationRow) {
  if (!isWhatsAppConfigured()) return 'skipped' as const
  const phone = await verifiedPhone(notification.userId)
  if (!phone) return 'skipped' as const
  const config = getWhatsAppConfig()

  // Fora da janela de 24h desde a última mensagem do usuário, o WhatsApp só
  // aceita modelos aprovados. Com TWILIO_CONTENT_SID_BUDGET_ALERT definido,
  // usamos o modelo com {{1}} = título e {{2}} = texto.
  const contentSid = process.env.TWILIO_CONTENT_SID_BUDGET_ALERT
  if (contentSid) {
    await twilio(config.accountSid, config.authToken).messages.create({
      from: config.from,
      to: phone,
      contentSid,
      contentVariables: JSON.stringify({
        1: notification.title,
        2: notification.body,
      }),
    })
  } else {
    await sendWhatsAppMessage(
      config,
      phone,
      `🔔 *${notification.title}*\n${notification.body}`,
    )
  }
  return 'sent' as const
}

const senders: Record<
  ExternalChannel,
  (n: NotificationRow) => Promise<'sent' | 'skipped'>
> = {
  web_push: sendWebPush,
  email: sendEmail,
  sms: sendSms,
  whatsapp: sendWhatsApp,
}

/**
 * Entrega o aviso por um canal no máximo uma vez. O canal é reservado na
 * linha da notificação antes do envio: duas execuções simultâneas (ou uma
 * nova tentativa) não mandam o mesmo aviso de novo.
 */
export async function deliverChannel(
  notificationId: string,
  channel: ExternalChannel,
) {
  const { count } = await prisma.notification.updateMany({
    where: {
      id: notificationId,
      deletedAt: null,
      NOT: { deliveredChannels: { has: channel } },
    },
    data: { deliveredChannels: { push: channel } },
  })
  if (count === 0) return 'already' as const

  const notification = await prisma.notification.findUniqueOrThrow({
    where: { id: notificationId },
    select: { id: true, userId: true, title: true, body: true, url: true },
  })

  try {
    return await senders[channel](notification)
  } catch (error) {
    // libera o canal para a próxima tentativa
    const current = await prisma.notification.findUnique({
      where: { id: notificationId },
      select: { deliveredChannels: true },
    })
    if (current) {
      await prisma.notification.update({
        where: { id: notificationId },
        data: {
          deliveredChannels: current.deliveredChannels.filter(
            (c) => c !== channel,
          ),
        },
      })
    }
    throw error
  }
}

/** Canais externos que o usuário ativou e o servidor suporta. */
export async function channelsFor(userId: string) {
  const prefs = await prisma.notificationPreference.findUnique({
    where: { userId },
  })
  const available = availableChannels()
  const wanted: Record<ExternalChannel, boolean> = {
    web_push: prefs?.webPush ?? true,
    email: prefs?.email ?? false,
    sms: prefs?.sms ?? false,
    whatsapp: prefs?.whatsapp ?? false,
  }
  return externalChannels.filter((c) => wanted[c] && available[c])
}
