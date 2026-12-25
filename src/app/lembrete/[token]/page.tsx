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
  type ConfirmedChannel,
} from '@/lib/debtor-invites'
import { smsSender } from '@/lib/budget-delivery'
import { claimPaid } from '@/lib/debtor-claims'
import { acceptLink } from '@/lib/debtor-whatsapp'
import { canText } from '@/lib/debtor-sms'
import { parsePhone } from '@/lib/lead-gifts'
import { callConfig } from '@/lib/phone-call'
import { debtorCallsOpen, reminderAccess } from '@/lib/reminder-access'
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

const confirmedChannel = (value: unknown): ConfirmedChannel =>
  value === 'sms' || value === 'call' ? value : 'email'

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
  const access = invite && (await reminderAccess(invite.reminder.userId))
  if (!invite || (status !== 'accepted' && !access))
    return (
      <InvitePage title={t('closedTitle')}>
        <p>{t('closedText')}</p>
      </InvitePage>
    )

  async function accept(by: ConfirmedChannel, form: FormData) {
    'use server'
    const channel = confirmedChannel(by)
    const field = channel === 'email' ? 'email' : 'phone'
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
      <InvitePage
        title={t(invite.call ? 'acceptedCallTitle' : 'acceptedTitle')}
      >
        {agreed}
        <p>
          {t(invite.call ? 'acceptedCallText' : 'acceptedText', {
            number: callConfig()?.from ?? '',
          })}
        </p>
        <p>{t('paidText', { name })}</p>
        <form action={paid}>
          <SubmitButton>{t('paid')}</SubmitButton>
        </form>
      </InvitePage>
    )
  if (status === 'pending' && searchParams.r === 'sent')
    return (
      <InvitePage title={t('sentTitle')}>
        <p>{t(!invite.email ? 'sentSmsText' : 'sentText')}</p>
        <a
          href={`/lembrete/${encodeURIComponent(token)}`}
          className="inline-flex min-h-11 items-center font-bold text-white underline underline-offset-4"
        >
          {t('changeContact')}
        </a>
      </InvitePage>
    )

  const error = ERRORS.find((item) => item === searchParams.r)
  const errorChannel = confirmedChannel(searchParams.por)
  const { channels } = reminder
  const whatsapp = channels.includes('whatsapp')
    ? await acceptLink(token, (await getRegion()).language)
    : null
  const byPhone = [
    channels.includes('sms') && smsSender() && ('sms' as const),
    channels.includes('call') &&
      access &&
      debtorCallsOpen(access) &&
      ('call' as const),
  ].flatMap((channel) => channel || [])
  const forms = [
    channels.includes('email') &&
      ({
        input: { type: 'email', name: 'email', autoComplete: 'email' },
        length: 254,
        buttons: ['email'],
      } as const),
    byPhone.length > 0 &&
      ({
        input: { type: 'tel', name: 'phone', autoComplete: 'tel-national' },
        length: 30,
        buttons: byPhone,
      } as const),
  ].flatMap((item) => item || [])
  const submit = {
    email: 'acceptEmail',
    sms: 'acceptSms',
    call: 'acceptCall',
  } as const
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
      {forms.map(({ input, length, buttons }, index) => {
        const failed = buttons.some((item) => item === errorChannel)
          ? error
          : undefined
        const secondary = Boolean(whatsapp) || index > 0
        return (
          <form key={input.name} className="space-y-4">
            {secondary && (
              <p className="font-bold text-white">
                {t(input.name === 'phone' ? 'orPhone' : 'orEmail')}
              </p>
            )}
            <label className="block space-y-2">
              <span className="text-base font-bold text-white">
                {t(input.name)}
              </span>
              <input
                {...input}
                required
                maxLength={length}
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
            {buttons.map((channel, position) => (
              <SubmitButton
                key={channel}
                action={accept.bind(null, channel)}
                secondary={secondary || position > 0}
              >
                {t(submit[channel])}
              </SubmitButton>
            ))}
            {byPhone.includes('call') && input.name === 'phone' && (
              <p className="text-sm">{t('callHint')}</p>
            )}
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
