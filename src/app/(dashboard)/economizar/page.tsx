import { redirect } from 'next/navigation'
import { getNotificationUserId } from '@/lib/notifications'
import { LockedTool } from '@/components/plans/locked-tool'
import { currentAccess, loadBillingAccount } from '@/lib/billing-access'
import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'

import SavingsFinder from './_components/savings-finder'

// a primeira sincronização pode enviar até dois anos de cupons
export const maxDuration = 60

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Metadata')
  return { title: t('saveMoney') }
}

export default async function EconomizarPage() {
  const userId = await getNotificationUserId()
  if (!userId) redirect('/sign-in')
  if (!(await currentAccess(await loadBillingAccount(userId)))) {
    const t = await getTranslations('Metadata')
    return <LockedTool name={t('saveMoney')} />
  }
  return <SavingsFinder />
}
