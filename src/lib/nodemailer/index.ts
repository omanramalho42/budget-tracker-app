import nodemailer from 'nodemailer'
import path from 'node:path'
import type { Translate } from '@/i18n/types'
import { prisma } from '@/lib/prisma'
import { emailUnsubscribeUrl } from '@/lib/email-unsubscribe'
import { newsEmail } from '@/lib/news-email'
import { WELCOME_EMAIL_TEMPLATE } from '@/lib/nodemailer/templates'

// Remetente usado no "from": precisa ser a mesma conta autenticada no Gmail
export const mailSender = (process.env.NODEMAILER_EMAIL || '').trim()

const smtpHost = process.env.SMTP_HOST || 'smtp.gmail.com'
const smtpPort = Number(process.env.SMTP_PORT) || 465
const rawPassword = process.env.NODEMAILER_PASSWORD || ''

// O Google mostra a senha de app em blocos ("abcd efgh ijkl mnop");
// colada assim na Vercel, os espaços fazem o login SMTP falhar. Só tira os
// espaços no Gmail: em outros provedores a senha pode ter espaços de verdade.
const mailPassword =
  smtpHost === 'smtp.gmail.com' ? rawPassword.replace(/\s+/g, '') : rawPassword

export const isMailConfigured = Boolean(mailSender && mailPassword)

export const transporter = nodemailer.createTransport({
  // SMTP do Gmail por padrão; SMTP_HOST/SMTP_PORT permitem outro provedor
  host: smtpHost,
  port: smtpPort,
  secure: smtpPort === 465,
  // fora da porta 465 exige STARTTLS: nunca manda a senha sem criptografia
  requireTLS: smtpPort !== 465,
  auth: {
    user: mailSender,
    pass: mailPassword,
  },
  // falha rápido em vez de estourar o tempo limite da função na Vercel
  connectionTimeout: 15_000,
  greetingTimeout: 10_000,
  socketTimeout: 30_000,
})

// Traduz os erros do nodemailer para algo que o usuário consiga resolver
export function describeMailError(error: unknown, t: Translate<'MailErrors'>) {
  const err = error as { code?: string; responseCode?: number }
  if (err?.code === 'EAUTH' || err?.responseCode === 535) {
    return t('login')
  }
  if (
    err?.code === 'EENVELOPE' ||
    err?.responseCode === 550 ||
    err?.responseCode === 553
  ) {
    return t('recipients')
  }
  if (err?.responseCode === 552) {
    return t('tooLarge')
  }
  if (
    ['ETIMEDOUT', 'ECONNECTION', 'ESOCKET', 'EDNS'].includes(err?.code || '')
  ) {
    return t('connection')
  }
  return t('unknown')
}

export const sendWelcomeEmail = async ({ email, name }: WelcomeEmailData) => {
  const safeName = (name.trim() || 'amigo').replace(
    /[&<>"']/g,
    (character) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[character]!,
  )
  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL ||
    (process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : 'http://localhost:3000')
  const htmlTemplate = WELCOME_EMAIL_TEMPLATE.replace(
    '{{name}}',
    safeName,
  ).replace('{{appUrl}}', appUrl)

  const mailOptions = {
    from: `"Budget Tracker" <${mailSender}>`,
    to: email,
    subject: 'Boas-vindas ao Budget Tracker',
    text: `Boas-vindas, ${name || 'amigo'}! Sua conta está pronta. Acesse ${appUrl}`,
    html: htmlTemplate,
    attachments: [
      {
        filename: 'budget-tracker-logo.png',
        path: path.join(process.cwd(), 'public', 'logo.png'),
        cid: 'budget-tracker-logo',
      },
    ],
  }

  await transporter.sendMail(mailOptions)
}

export const sendNewsSummaryEmail = async ({
  userId,
  enabledAt,
  email,
  date,
  newsContent,
}: {
  userId: string
  enabledAt: string
  email: string
  date: string
  newsContent: string
}): Promise<void> => {
  const preferences = await prisma.budgetNotificationPreference.findUnique({
    where: { userId },
    select: { newsEnabledAt: true },
  })
  if (preferences?.newsEnabledAt?.toISOString() !== enabledAt) return
  const stop = emailUnsubscribeUrl(userId, 'news', new Date(enabledAt))
  const content = newsEmail(date, newsContent, stop)

  const mailOptions = {
    from: `"Budget Tracker" <${mailSender}>`,
    to: email,
    subject: `Novidades financeiras · ${date}`,
    ...content,
    headers: {
      'List-Unsubscribe': `<${stop}>`,
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    },
  }

  await transporter.sendMail(mailOptions)
}
