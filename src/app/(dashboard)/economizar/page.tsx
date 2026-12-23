import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'

import SavingsFinder from './_components/savings-finder'

// a primeira sincronização pode enviar até dois anos de cupons
export const maxDuration = 60

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Metadata')
  return { title: t('saveMoney') }
}

export default function EconomizarPage() {
  return <SavingsFinder />
}
