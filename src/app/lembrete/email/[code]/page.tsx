import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'

import {
  acceptInvite,
  findInviteByEmail,
  stopDebtorEmails,
} from '@/lib/debtor-invites'
import { inviterName, inviteStatus } from '@/lib/reminders'

import { InvitePage } from '../../invite-page'
import { SubmitButton } from '../../submit-button'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('DebtorInvite')
  return { title: t('pageTitle'), robots: { index: false } }
}

/** Aberta pelo email: confirma o endereço ou para os lembretes. */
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
    await stopDebtorEmails(code)
    redirect(path)
  }

  const name = inviterName(invite.reminder.user) || t('someone')
  const stopping = searchParams.parar !== undefined
  const accepted = status === 'accepted'
  return (
    <InvitePage
      title={t(
        stopping ? 'stopTitle' : accepted ? 'acceptedTitle' : 'confirmTitle',
      )}
    >
      <p>
        {t(stopping ? 'stopText' : accepted ? 'acceptedText' : 'confirmText', {
          name,
        })}
      </p>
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
