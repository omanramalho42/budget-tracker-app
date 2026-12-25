import 'server-only'

import { toLocale, type Region } from '@/i18n/config'
import { regionTranslator } from '@/i18n/region'
import { appUrl } from '@/lib/app-url'
import { button, escape, font } from '@/lib/lead-messages'
import { formatMoney } from '@/lib/reminders'

type Copy = {
  region: Region
  emailToken: string
  subject: string
  title: string
  paragraphs: string[]
  action: { label: string; url: string }
  why: string
  stop: string
}

// as páginas pedem um toque: leitores de email abrem os links sozinhos
const emailPage = (emailToken: string) =>
  appUrl(`/lembrete/email/${emailToken}`)

function render(copy: Copy) {
  const { action } = copy
  const stopPage = `${emailPage(copy.emailToken)}?parar`
  const paragraph = (text: string) =>
    `<p style="margin:0 0 20px;${font}font-size:16px;line-height:1.6;color:#d3c8f2;">${escape(text)}</p>`
  const html = `<!DOCTYPE html>
<html lang="${copy.region.language}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(copy.subject)}</title></head>
<body style="margin:0;padding:0;background:#120733;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#120733;"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#1a0b47;border-radius:24px;">
<tr><td style="padding:32px 28px;">
<h1 style="margin:0 0 16px;${font}font-size:26px;line-height:1.2;font-weight:800;color:#ffffff;">${escape(copy.title)}</h1>
${copy.paragraphs.map(paragraph).join('\n')}
${button(action.url, action.label, 'background:#ff8a2b;color:#1a0b47;')}
</td></tr></table>
<p style="max-width:520px;margin:20px auto 0;${font}font-size:13px;line-height:1.6;color:#b9abe3;">${escape(copy.why)} <a href="${escape(stopPage)}" style="color:#ffffff;">${escape(copy.stop)}</a></p>
</td></tr></table>
</body></html>`
  return {
    subject: copy.subject,
    html,
    text: [
      copy.title,
      ...copy.paragraphs,
      `${action.label}: ${action.url}`,
      `${copy.why} ${copy.stop}: ${stopPage}`,
    ].join('\n\n'),
    headers: {
      'List-Unsubscribe': `<${appUrl(`/api/lembrete/parar?c=${copy.emailToken}`)}>`,
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    },
  }
}

type Recipient = { region: Region; emailToken: string; name: string }

/** Sem valor nem data: o endereço ainda pode ser de outra pessoa. */
export function debtorConfirmationEmail({
  region,
  emailToken,
  name,
}: Recipient) {
  const t = regionTranslator(region)
  const who = { name: name || t('DebtorEmail.someone') }
  return render({
    region,
    emailToken,
    subject: t('DebtorEmail.confirmSubject'),
    title: t('DebtorEmail.confirmTitle'),
    paragraphs: [
      t('DebtorEmail.confirmText', who),
      t('DebtorEmail.confirmIgnore'),
    ],
    action: {
      label: t('DebtorEmail.confirmAction'),
      url: emailPage(emailToken),
    },
    why: t('DebtorEmail.confirmWhy'),
    stop: t('DebtorEmail.stop'),
  })
}

export function debtorReminderEmail({
  region,
  emailToken,
  token,
  name,
  amount,
  currency,
  dueDate,
}: Recipient & {
  token: string
  amount: number
  currency: string
  dueDate: Date
}) {
  const t = regionTranslator(region)
  const facts = {
    name: name || t('DebtorEmail.someone'),
    amount: formatMoney(amount, currency),
    date: new Intl.DateTimeFormat(toLocale(region), {
      dateStyle: 'short',
      timeZone: 'UTC',
    }).format(dueDate),
  }
  return render({
    region,
    emailToken,
    subject: t('DebtorEmail.reminderSubject', facts),
    title: t('DebtorEmail.reminderTitle'),
    paragraphs: [
      t('DebtorEmail.reminderText', facts),
      t('DebtorEmail.reminderContact', facts),
    ],
    action: {
      label: t('DebtorInvite.paid'),
      url: appUrl(`/lembrete/${token}`),
    },
    why: t('DebtorEmail.reminderWhy', facts),
    stop: t('DebtorEmail.stop'),
  })
}
