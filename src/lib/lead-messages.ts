import 'server-only'
import type { Language } from '@/i18n/config'
import { regionTranslator } from '@/i18n/region'
import type { CountryCode } from '@/i18n/config'
import { publicUrl } from '@/lib/app-url'
import { leadFiles, leadTexts } from '@/lib/lead-gifts'
import { trialCredits, trialDays } from '@/lib/plan-catalog'

/** Trailer e ebook, para quem escreveu primeiro e abriu a conversa. */
export function leadGiftMessages(language: Language) {
  const { message, plans, footer } = leadTexts[language]
  return [
    {
      url: publicUrl(leadFiles.trailer),
      caption: `${message}\n\n${plans}: ${publicUrl('/planos')}\n\n${footer}`,
    },
    { url: publicUrl(leadFiles.ebook), caption: '' },
  ]
}

export const escape = (text: string) =>
  text.replace(/[&<>"]/g, (char) => `&#${char.charCodeAt(0)};`)

export const font =
  "font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;"

export const button = (href: string, label: string, colors: string) =>
  `<a href="${escape(href)}" style="display:block;${colors}${font}font-size:17px;font-weight:700;line-height:24px;text-align:center;text-decoration:none;padding:16px 20px;border-radius:14px;">${escape(label)}</a>`

/** Email com o ebook, o trailer e os links para o teste grátis e os planos. */
export function leadEmail(lead: {
  language: Language
  country: CountryCode
  token: string
}) {
  const translate = regionTranslator(lead)
  const facts = { days: trialDays, credits: trialCredits }
  const t = (key: Parameters<typeof text>[0]) => text(key)
  function text(
    key:
      | 'subject' | 'preview' | 'title' | 'intro' | 'download' | 'trailer'
      | 'trialTitle' | 'trialText' | 'benefitScan' | 'benefitWhatsApp'
      | 'benefitAsk' | 'benefitPrices' | 'start' | 'plansTitle' | 'plansText'
      | 'plans' | 'why' | 'leave',
  ) {
    return translate(`LeadEmail.${key}`, facts)
  }
  const ebook = publicUrl(leadFiles.ebook)
  const trailer = publicUrl(leadFiles.trailer)
  const signUp = publicUrl('/sign-up')
  const plans = publicUrl('/planos')
  const leave = publicUrl(`/lista/sair?c=${lead.token}`)
  const paragraph = (content: string, color = '#d3c8f2') =>
    `<p style="margin:0 0 20px;${font}font-size:16px;line-height:1.6;color:${color};">${escape(content)}</p>`
  const title = (content: string, size: number) =>
    `<h2 style="margin:0 0 12px;${font}font-size:${size}px;line-height:1.15;font-weight:800;color:#ffffff;">${escape(content)}</h2>`
  const benefits = [
    t('benefitScan'),
    t('benefitWhatsApp'),
    t('benefitAsk'),
    t('benefitPrices'),
  ]

  const html = `<!DOCTYPE html>
<html lang="${lead.language}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(t('subject'))}</title></head>
<body style="margin:0;padding:0;background:#120733;">
<div style="display:none;max-height:0;overflow:hidden;">${escape(t('preview'))}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#120733;"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#1a0b47;border-radius:24px;">
<tr><td align="center" style="padding:36px 28px 0;">
<a href="${escape(ebook)}"><img src="${escape(publicUrl(leadFiles.coverPicture))}" width="220" alt="${escape(t('download'))}" style="display:block;width:220px;height:auto;border:0;border-radius:12px;"></a>
</td></tr>
<tr><td style="padding:28px 28px 8px;">
${title(t('title'), 30)}
${paragraph(t('intro'))}
${button(ebook, t('download'), 'background:#ff8a2b;color:#1a0b47;')}
</td></tr>
<tr><td style="padding:32px 28px 8px;">
${title(t('trialTitle'), 24)}
${paragraph(t('trialText'))}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 24px;">
${benefits.map((line) => `<tr><td width="28" valign="top" style="${font}font-size:16px;line-height:1.5;color:#6ff0d0;padding:0 0 10px;">&#10003;</td><td style="${font}font-size:16px;line-height:1.5;color:#ffffff;padding:0 0 10px;">${escape(line)}</td></tr>`).join('\n')}
</table>
${button(signUp, t('start'), 'background:#ffffff;color:#1a0b47;')}
</td></tr>
<tr><td align="center" style="padding:32px 28px 0;">
<a href="${escape(trailer)}" style="text-decoration:none;"><img src="${escape(publicUrl(leadFiles.trailerPicture))}" width="240" alt="${escape(t('trailer'))}" style="display:block;width:240px;height:auto;border:0;border-radius:16px;"></a>
<p style="margin:12px 0 0;"><a href="${escape(trailer)}" style="${font}font-size:16px;font-weight:700;color:#ffffff;">${escape(t('trailer'))}</a></p>
</td></tr>
<tr><td style="padding:32px 28px 36px;">
${title(t('plansTitle'), 24)}
${paragraph(t('plansText'))}
${button(plans, t('plans'), 'background:#6229dc;color:#ffffff;')}
</td></tr>
</table>
<p style="max-width:520px;margin:20px auto 0;${font}font-size:13px;line-height:1.6;color:#b9abe3;">${escape(t('why'))} <a href="${escape(leave)}" style="color:#ffffff;">${escape(t('leave'))}</a></p>
</td></tr></table>
</body></html>`

  const plainText = [
    t('title'),
    t('intro'),
    `${t('download')}: ${ebook}`,
    `${t('trialTitle')}\n${t('trialText')}`,
    benefits.map((line) => `- ${line}`).join('\n'),
    `${t('start')}: ${signUp}`,
    `${t('trailer')}: ${trailer}`,
    `${t('plansTitle')}\n${t('plansText')}`,
    `${t('plans')}: ${plans}`,
    `${t('why')} ${t('leave')}: ${leave}`,
  ].join('\n\n')

  return {
    subject: t('subject'),
    html,
    text: plainText,
    headers: {
      'List-Unsubscribe': `<${publicUrl(`/api/lista/sair?c=${lead.token}`)}>`,
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    },
  }
}
