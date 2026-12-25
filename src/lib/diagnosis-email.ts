import 'server-only'
import { regionTranslator, savedRegion } from '@/i18n/region'
import { appUrl } from '@/lib/app-url'
import { readLead } from '@/lib/diagnosis-leads'
import { button, escape, font } from '@/lib/lead-messages'
import { planChoicePath } from '@/lib/plan-choice'

/** Cópia do resultado do quiz, com o link para continuar no app. */
export function diagnosisEmail(
  lead: Parameters<typeof readLead>[0] & {
    language: string
    country: string
    token: string
  },
) {
  const region = savedRegion(lead)
  const t = regionTranslator(region)
  const { level, profile, leak, firstStep } = readLead(lead)
  const step =
    firstStep === 'cap'
      ? t('Diagnosis.locked_cap', {
          category: leak ? t(`Diagnosis.leak_${leak}`) : '',
        })
      : t(`Diagnosis.locked_${firstStep}`)
  const text = {
    subject: t('DiagnosisEmail.subject', { score: lead.score }),
    level: t(`Diagnosis.level_${level}`),
    score: `${lead.score} ${t('Diagnosis.outOf')}`,
    profile: `${t('Diagnosis.yourProfile')}: ${t(`Diagnosis.profile_${profile}`)}`,
    about: t(`Diagnosis.about_${profile}`),
    start: t('Diagnosis.startHere'),
    invite: t('DiagnosisEmail.invite'),
    open: t('DiagnosisEmail.open'),
    why: t('DiagnosisEmail.why'),
    leave: t('LeadEmail.leave'),
  }
  const plans = appUrl(planChoicePath({ plan: 'PREMIUM', months: 1 }))
  const leave = appUrl(`/lista/sair?c=${lead.token}`)
  const line = (content: string, style: string) =>
    `<p style="margin:0 0 16px;${font}${style}">${escape(content)}</p>`

  const html = `<!DOCTYPE html>
<html lang="${region.language}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(text.subject)}</title></head>
<body style="margin:0;padding:0;background:#120733;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#120733;"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#1a0b47;border-radius:24px;">
<tr><td style="padding:36px 28px;">
${line(text.level, 'font-size:28px;line-height:1.15;font-weight:800;color:#ffffff;')}
${line(text.score, 'font-size:40px;line-height:1;font-weight:800;color:#6ff0d0;')}
${line(text.profile, 'font-size:20px;line-height:1.3;font-weight:700;color:#ffffff;')}
${line(text.about, 'font-size:16px;line-height:1.6;color:#d3c8f2;')}
${line(`${text.start}: ${step}`, 'font-size:17px;line-height:1.5;font-weight:700;color:#ffffff;')}
${line(text.invite, 'font-size:16px;line-height:1.6;color:#d3c8f2;')}
${button(plans, text.open, 'background:#ff8a2b;color:#1a0b47;')}
</td></tr>
</table>
<p style="max-width:520px;margin:20px auto 0;${font}font-size:13px;line-height:1.6;color:#b9abe3;">${escape(text.why)} <a href="${escape(leave)}" style="color:#ffffff;">${escape(text.leave)}</a></p>
</td></tr></table>
</body></html>`

  return {
    subject: text.subject,
    html,
    text: [
      text.level,
      text.score,
      text.profile,
      text.about,
      `${text.start}: ${step}`,
      text.invite,
      `${text.open}: ${plans}`,
      `${text.why} ${text.leave}: ${leave}`,
    ].join('\n\n'),
    headers: {
      'List-Unsubscribe': `<${appUrl(`/api/lista/sair?c=${lead.token}`)}>`,
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    },
  }
}
