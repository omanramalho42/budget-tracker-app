import nodemailer from 'nodemailer'
import path from 'node:path'
import {
  WELCOME_EMAIL_TEMPLATE,
  NEWS_SUMMARY_EMAIL_TEMPLATE,
} from '@/lib/nodemailer/templates'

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
export function describeMailError(error: unknown) {
  const err = error as { code?: string; responseCode?: number }
  if (err?.code === 'EAUTH' || err?.responseCode === 535) {
    return 'O servidor de e-mail recusou o login. Confira NODEMAILER_EMAIL e NODEMAILER_PASSWORD (no Gmail, use uma senha de app).'
  }
  if (
    err?.code === 'EENVELOPE' ||
    err?.responseCode === 550 ||
    err?.responseCode === 553
  ) {
    return 'O servidor de e-mail recusou um dos destinatários. Confira os endereços.'
  }
  if (err?.responseCode === 552) {
    return 'Os anexos ficaram grandes demais para o servidor de e-mail. Exporte menos itens.'
  }
  if (
    ['ETIMEDOUT', 'ECONNECTION', 'ESOCKET', 'EDNS'].includes(err?.code || '')
  ) {
    return 'Não foi possível conectar ao servidor de e-mail. Tente novamente em instantes.'
  }
  return 'Não foi possível enviar o e-mail agora'
}

export const sendWelcomeEmail = async ({
  email,
  name,
  intro,
}: WelcomeEmailData) => {
  const safeName = (name.trim() || 'amigo').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]!)
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:3000')
  const htmlTemplate = WELCOME_EMAIL_TEMPLATE.replace('{{name}}', safeName).replace('{{appUrl}}', appUrl)

  const mailOptions = {
    from: `"Budget Tracker" <${mailSender}>`,
    to: email,
    subject: 'Boas-vindas ao Budget Tracker',
    text: `Boas-vindas, ${name || 'amigo'}! Sua conta está pronta. Acesse ${appUrl}`,
    html: htmlTemplate,
    attachments: [{ filename: 'budget-tracker-logo.png', path: path.join(process.cwd(), 'public', 'budget-tracker-brand.png'), cid: 'budget-tracker-logo' }],
  }

  await transporter.sendMail(mailOptions)
}

export const sendNewsSummaryEmail = async ({
  email,
  date,
  newsContent,
}: {
  email: string
  date: string
  newsContent: string
}): Promise<void> => {
  const htmlTemplate = NEWS_SUMMARY_EMAIL_TEMPLATE.replace(
    '{{date}}',
    date,
  ).replace('{{newsContent}}', newsContent)

  const mailOptions = {
    from: `"Budget Tracker News" <budgetTracker@example.com>`,
    to: email,
    subject: `📈 Finance News Summary Today - ${date}`,
    text: `Today's finance news summary from budgetTracker`,
    html: htmlTemplate,
  }

  await transporter.sendMail(mailOptions)
}
