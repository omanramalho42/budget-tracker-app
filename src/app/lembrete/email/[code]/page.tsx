import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'

import { claimPaid } from '@/lib/debtor-claims'
import {
  acceptInvite,
  findInviteByEmail,
  stopDebtorReminders,
} from '@/lib/debtor-invites'
import { callConfig } from '@/lib/phone-call'
import { inviterName, inviteStatus } from '@/lib/reminders'

import { InvitePage } from '../../invite-page'
import { SubmitButton } from '../../submit-button'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('DebtorInvite')
  return { title: t('pageTitle'), robots: { index: false } }
}

/** Aberta pelo email ou SMS: confirma o contato, avisa que pagou ou para os lembretes. */
export default async function DebtorEmailPage({
  params: { code },
  searchParams,
}: {
  params: { code: string }
  searchParams: { parar?: string }
}) {
  const [t, invite] = await Promise.all([
    getTranslations('DebtorInvite'),
    findInviteByEmail(code),
  ])
  const status = invite && inviteStatus(invite)
  if (!invite || status === 'declined' || status === 'invited')
    return (
      <InvitePage title={t(invite ? 'stoppedTitle' : 'closedTitle')}>
        <p>{t(invite ? 'stoppedText' : 'closedText')}</p>
      </InvitePage>
    )

  const path = `/lembrete/email/${encodeURIComponent(code)}`
  async function confirm() {
    'use server'
    await acceptInvite(code)
    redirect(path)
  }
  async function stop() {
    'use server'
    await stopDebtorReminders(code)
    redirect(path)
  }

  async function paid() {
    'use server'
    // o código da página do convite não vem do formulário
    const current = await findInviteByEmail(code)
    if (current) await claimPaid(current.token)
    redirect(path)
  }

  const name = inviterName(invite.reminder.user) || t('someone')
  const stopping = searchParams.parar !== undefined
  const accepted = status === 'accepted'
  const claimed = accepted && Boolean(invite.paidClaimedAt)
  return (
    <InvitePage
      title={t(
        stopping
          ? 'stopTitle'
          : claimed
            ? 'claimedTitle'
            : accepted
              ? invite.call
                ? 'acceptedCallTitle'
                : 'acceptedTitle'
              : 'confirmTitle',
      )}
    >
      <p>
        {t(
          stopping
            ? 'stopText'
            : claimed
              ? 'claimedText'
              : accepted
                ? invite.call
                  ? 'acceptedCallText'
                  : 'acceptedText'
                : invite.call
                  ? 'confirmCallText'
                  : 'confirmText',
          { name, number: callConfig()?.from ?? '' },
        )}
      </p>
      {!stopping && accepted && !claimed && (
        <form action={paid}>
          <SubmitButton>{t('paid')}</SubmitButton>
        </form>
      )}
      {!stopping && !accepted && (
        <form action={confirm}>
          <SubmitButton>{t('confirm')}</SubmitButton>
        </form>
      )}
      <form action={stop}>
        <SubmitButton secondary={!stopping}>{t('stop')}</SubmitButton>
      </form>
    </InvitePage>
  )
}
