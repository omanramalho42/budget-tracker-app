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
import { claimPaid } from '@/lib/debtor-claims'
import { acceptLink } from '@/lib/debtor-whatsapp'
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
const ERRORS = ['email', 'blocked', 'tooMany', 'failed'] as const

export default async function DebtorInvitePage({
  params: { token },
  searchParams,
}: {
  params: { token: string }
  searchParams: { r?: string }
}) {
  const [t, locale, invite] = await Promise.all([
    getTranslations('DebtorInvite'),
    getLocale(),
    findInvite(token),
  ])
  const status = invite && inviteStatus(invite)
  if (!invite || status === 'declined')
    return (
      <InvitePage title={t(invite ? 'declinedTitle' : 'closedTitle')}>
        <p>{t(invite ? 'declinedText' : 'closedText')}</p>
      </InvitePage>
    )

  async function accept(form: FormData) {
    'use server'
    const email = emailSchema.safeParse(form.get('email'))
    const result = email.success
      ? await requestConfirmation(
          token,
          {
            email: email.data,
            ip: headers().get('x-forwarded-for')?.split(',')[0].trim() ?? '',
          },
          await getRegion(),
        )
      : 'email'
    redirect(`/lembrete/${encodeURIComponent(token)}?r=${result}`)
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
        <p>{t('sentText')}</p>
        <a
          href={`/lembrete/${encodeURIComponent(token)}`}
          className="inline-flex min-h-11 items-center font-bold text-white underline underline-offset-4"
        >
          {t('changeEmail')}
        </a>
      </InvitePage>
    )

  const error = ERRORS.find((item) => item === searchParams.r)
  const whatsapp = await acceptLink(token, (await getRegion()).language)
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
          <p className="pt-3 font-bold text-white">{t('orEmail')}</p>
        </div>
      )}
      <form action={accept} className="space-y-4">
        <label className="block space-y-2">
          <span className="text-base font-bold text-white">{t('email')}</span>
          <input
            type="email"
            name="email"
            required
            maxLength={254}
            autoComplete="email"
            aria-describedby={error ? 'invite-error' : undefined}
            aria-invalid={error === 'email' || undefined}
            className="min-h-14 w-full rounded-2xl border-0 bg-white px-5 text-lg text-[#1a0b47] focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-[#ff8a2b]"
          />
        </label>
        {error && (
          <p
            id="invite-error"
            role="alert"
            className="text-base font-bold text-[#ffb47d]"
          >
            {t(`errors.${error}`, { name })}
          </p>
        )}
        <SubmitButton secondary={Boolean(whatsapp)}>
          {t(whatsapp ? 'acceptEmail' : 'accept')}
        </SubmitButton>
      </form>
      <form action={decline}>
        <SubmitButton secondary>{t('decline')}</SubmitButton>
      </form>
      <p className="text-sm">{t('privacy', { name })}</p>
    </InvitePage>
  )
}
