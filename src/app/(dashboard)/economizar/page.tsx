import { redirect } from 'next/navigation'
import { getNotificationUserId } from '@/lib/notifications'
import { entitlement, loadBillingAccount } from '@/lib/billing-access'
import type { Metadata } from 'next'

import SavingsFinder from './_components/savings-finder'

// a primeira sincronização pode enviar até dois anos de cupons
export const maxDuration = 60
export const metadata: Metadata = { title: 'Economizar' }

export default async function EconomizarPage() {
  const userId = await getNotificationUserId()
  if (!userId) redirect('/sign-in')
  if (!entitlement(await loadBillingAccount(userId))) redirect('/planos')
  return <SavingsFinder />
}
