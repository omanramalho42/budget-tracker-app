import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'

import { PlansDialogProvider } from '@/components/plans/plans-dialog'
import { UNCATEGORIZED } from '@/lib/constants'
import { getNotificationUserId } from '@/lib/notifications'
import { prisma } from '@/lib/prisma'
import { readQuickType, type QuickType } from '@/lib/quick-link'

import { QuickEntry } from './quick-entry'

const DAY_MS = 86_400_000
const RECENT_DAYS = 90
/** Categorias a um toque; as outras ficam na busca. */
const SHOWN = 6

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('QuickEntry')
  return { title: t('title') }
}

/** As mais usadas nos últimos meses e, se faltarem, as outras. */
async function categoriesOf(userId: string, type: QuickType) {
  const [categories, used] = await Promise.all([
    prisma.category.findMany({
      where: { userId, type, name: { not: UNCATEGORIZED } },
      select: { id: true, name: true, icon: true },
      orderBy: { name: 'asc' },
    }),
    prisma.transaction.groupBy({
      by: ['categoryId'],
      where: {
        userId,
        type,
        date: { gte: new Date(Date.now() - RECENT_DAYS * DAY_MS) },
      },
      _count: { _all: true },
    }),
  ])
  const uses = new Map(used.map((row) => [row.categoryId, row._count._all]))
  return categories
    .sort((a, b) => (uses.get(b.id) ?? 0) - (uses.get(a.id) ?? 0))
    .slice(0, SHOWN)
}

export default async function QuickPage({
  searchParams,
}: {
  searchParams: { nova?: string | string[] }
}) {
  const userId = await getNotificationUserId()
  // recém-cadastrada, a conta ainda não tem moeda nem banco
  if (!userId) redirect('/wizard')
  const [settings, accounts, expanse, income] = await Promise.all([
    prisma.userSettings.findUnique({
      where: { userId },
      select: { currency: true },
    }),
    prisma.bankAccount.findMany({
      where: { userId },
      orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
      select: {
        id: true,
        name: true,
        color: true,
        currency: true,
        isDefault: true,
      },
    }),
    categoriesOf(userId, 'expanse'),
    categoriesOf(userId, 'income'),
  ])
  if (!settings) redirect('/wizard')
  return (
    // o scanner usa créditos: sem saldo, mostra os planos
    <PlansDialogProvider>
      <QuickEntry
        startType={readQuickType(searchParams.nova)}
        currency={settings.currency}
        accounts={accounts}
        categories={{ expanse, income }}
      />
    </PlansDialogProvider>
  )
}
