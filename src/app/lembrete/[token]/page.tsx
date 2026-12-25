import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { getLocale, getTranslations } from 'next-intl/server'
import { z } from 'zod'

import { getRegion } from '@/i18n/region'
import {
  declineInvite,
  findInvite,
  requestConfirmation,
} from '@/lib/debtor-invites'
import { smsSender } from '@/lib/budget-delivery'
import { claimPaid } from '@/lib/debtor-claims'
import { acceptLink } from '@/lib/debtor-whatsapp'
import { canText } from '@/lib/debtor-sms'
import { parsePhone } from '@/lib/lead-gifts'
import { remindersAllowed } from '@/lib/reminder-access'
import {
  formatMoney,
  inviterName,
  inviteStatus,
  remainingAmount,
} from '@/lib/reminders'

import { InvitePage } from '../invite-page'
import { SubmitButton } from '../submit-button'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('DebtorInvite')
  return { title: t('pageTitle'), robots: { index: false } }
}

const emailSchema = z.string().trim().toLowerCase().email().max(254)
const phoneSchema = z
  .string()
  .max(30)
  .transform((value) => parsePhone(value, 'BR') ?? '')
  .refine(canText)
const ERRORS = ['email', 'phone', 'blocked', 'tooMany', 'failed'] as const

const fieldClass =
  'min-h-14 w-full rounded-2xl border-0 bg-white px-5 text-lg text-[#1a0b47] focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-[#ff8a2b]'

export default async function DebtorInvitePage({
  params: { token },
  searchParams,
}: {
  params: { token: string }
  searchParams: { r?: string; por?: string }
}) {
  const [t, locale, invite] = await Promise.all([
    getTranslations('DebtorInvite'),
    getLocale(),
    findInvite(token),
  ])
  const status = invite && inviteStatus(invite)
  if (status === 'declined')
    return (
      <InvitePage title={t('declinedTitle')}>
        <p>{t('declinedText')}</p>
      </InvitePage>
    )
  // sem o plano de quem convidou, um novo aceite não teria lembrete
  if (
    !invite ||
    (status !== 'accepted' && !(await remindersAllowed(invite.reminder.userId)))
  )
    return (
      <InvitePage title={t('closedTitle')}>
        <p>{t('closedText')}</p>
      </InvitePage>
    )

  async function accept(form: FormData) {
    'use server'
    const channel = form.get('channel') === 'sms' ? 'sms' : 'email'
    const field = channel === 'sms' ? 'phone' : 'email'
    const contact = (field === 'phone' ? phoneSchema : emailSchema).safeParse(
      form.get(field),
    )
    const result = contact.success
      ? await requestConfirmation(
          token,
          {
            channel,
            to: contact.data,
            ip: headers().get('x-forwarded-for')?.split(',')[0].trim() ?? '',
          },
          await getRegion(),
        )
      : field
    redirect(
      `/lembrete/${encodeURIComponent(token)}?r=${result}&por=${channel}`,
    )
  }
  async function decline() {
    'use server'
    await declineInvite(token)
    redirect(`/lembrete/${encodeURIComponent(token)}`)
  }

  async function paid() {
    'use server'
    await claimPaid(token)
    redirect(`/lembrete/${encodeURIComponent(token)}`)
  }

  const { reminder } = invite
  const name = inviterName(reminder.user) || t('someone')
  const agreed = (
    <p className="rounded-2xl bg-white/10 p-5">
      <span className="block text-3xl font-black tabular-nums text-white">
        {formatMoney(remainingAmount(reminder), reminder.currency)}
      </span>
      {t('agreedFor', {
        date: new Intl.DateTimeFormat(locale, {
          dateStyle: 'long',
          timeZone: 'UTC',
        }).format(reminder.dueDate),
      })}
    </p>
  )
  if (status === 'accepted')
    return invite.paidClaimedAt ? (
      <InvitePage title={t('claimedTitle')}>
        <p>{t('claimedText', { name })}</p>
      </InvitePage>
    ) : (
      <InvitePage title={t('acceptedTitle')}>
        {agreed}
        <p>{t('acceptedText')}</p>
        <p>{t('paidText', { name })}</p>
        <form action={paid}>
          <SubmitButton>{t('paid')}</SubmitButton>
        </form>
      </InvitePage>
    )
  if (status === 'pending' && searchParams.r === 'sent')
    return (
      <InvitePage title={t('sentTitle')}>
        <p>{t(invite.sms ? 'sentSmsText' : 'sentText')}</p>
        <a
          href={`/lembrete/${encodeURIComponent(token)}`}
          className="inline-flex min-h-11 items-center font-bold text-white underline underline-offset-4"
        >
          {t('changeContact')}
        </a>
      </InvitePage>
    )

  const error = ERRORS.find((item) => item === searchParams.r)
  const errorChannel = searchParams.por === 'sms' ? 'sms' : 'email'
  const { channels } = reminder
  const whatsapp = channels.includes('whatsapp')
    ? await acceptLink(token, (await getRegion()).language)
    : null
  const forms = [
    channels.includes('email') &&
      ({
        channel: 'email',
        input: { type: 'email', name: 'email', autoComplete: 'email' },
        label: t('email'),
        submit: 'acceptEmail',
      } as const),
    channels.includes('sms') &&
      smsSender() &&
      ({
        channel: 'sms',
        input: { type: 'tel', name: 'phone', autoComplete: 'tel-national' },
        label: t('phone'),
        submit: 'acceptSms',
      } as const),
  ].flatMap((item) => item || [])
  return (
    <InvitePage title={t('title', { name })}>
      {agreed}
      <p>{t(reminder.recurrence ? 'textRecurring' : 'text')}</p>
      {whatsapp && (
        <div className="space-y-3">
          <a
            href={whatsapp}
            className="flex min-h-14 w-full items-center justify-center rounded-2xl bg-[#ff8a2b] px-6 text-center text-lg font-black text-[#1a0b47] focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            {t('acceptWhatsApp')}
          </a>
          <p className="text-sm">{t('whatsAppHint')}</p>
        </div>
      )}
      {!whatsapp && !forms.length && <p>{t('noChannel')}</p>}
      {forms.map(({ channel, input, label, submit }, index) => {
        const failed = channel === errorChannel ? error : undefined
        return (
          <form key={channel} action={accept} className="space-y-4">
            {(whatsapp || index > 0) && (
              <p className="font-bold text-white">
                {t(channel === 'sms' ? 'orSms' : 'orEmail')}
              </p>
            )}
            <input type="hidden" name="channel" value={channel} />
            <label className="block space-y-2">
              <span className="text-base font-bold text-white">{label}</span>
              <input
                {...input}
                required
                maxLength={channel === 'sms' ? 30 : 254}
                aria-describedby={failed ? 'invite-error' : undefined}
                aria-invalid={
                  failed === 'email' || failed === 'phone' || undefined
                }
                className={fieldClass}
              />
            </label>
            {failed && (
              <p
                id="invite-error"
                role="alert"
                className="text-base font-bold text-[#ffb47d]"
              >
                {t(`errors.${failed}`, { name })}
              </p>
            )}
            <SubmitButton secondary={Boolean(whatsapp) || index > 0}>
              {t(submit)}
            </SubmitButton>
          </form>
        )
      })}
      <form action={decline}>
        <SubmitButton secondary>{t('decline')}</SubmitButton>
      </form>
      <p className="text-sm">{t('privacy', { name })}</p>
    </InvitePage>
  )
}
