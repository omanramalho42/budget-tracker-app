// lib/email/account-link-confirmation.ts
import type { Translator } from "@/i18n/region"
import { transporter } from "@/lib/nodemailer" // ajuste o path conforme onde o transporter vive no seu projeto

export async function sendAccountLinkConfirmationEmail(opts: {
  to: string
  confirmToken: string
  requestingAppName: string
  scopes: string[]
  t: Translator
}) {
  const { t, requestingAppName: app } = opts
  const confirmUrl = `${process.env.APP_URL}/account-link/confirm?token=${opts.confirmToken}`
  const declineUrl = `${process.env.APP_URL}/account-link/decline?token=${opts.confirmToken}`

  await transporter.sendMail({
    from: process.env.NODEMAILER_EMAIL!,
    to: opts.to,
    subject: t('AccountLinkEmail.subject', { app }),
    html: `
      <p>${t('AccountLinkEmail.intro', { app })}</p>
      <p>${t('AccountLinkEmail.scopes', { scopes: opts.scopes.join(", ") })}</p>
      <p>${t('AccountLinkEmail.ifYou')}</p>
      <p><a href="${confirmUrl}">${t('AccountLinkEmail.confirm')}</a></p>
      <p>${t('AccountLinkEmail.ifNotYou')}</p>
      <p><a href="${declineUrl}">${t('AccountLinkEmail.decline')}</a></p>
      <p>${t('AccountLinkEmail.expires')}</p>
    `,
  })
}