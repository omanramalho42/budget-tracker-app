import { useTranslations } from 'next-intl'
import React, { useCallback, useMemo } from 'react'

import { UserSettings } from '@prisma/client'
import { useQuery } from '@tanstack/react-query'

import { GetAccountsResponseType } from '@/app/api/accounts/route'
import { GetBalanceStatsResponseType } from '@/app/api/stats/balance/route'

import CountUp from 'react-countup'

import SkeletonWrapper from '@/components/skeleton-wrapper'
import { Card } from '@/components/ui/card'

import { DateToUTCDate, GetFormatterForCurrency } from '@/lib/helpers'

import { TrendingDown, TrendingUp, Wallet } from 'lucide-react'

interface StatsCardsProps {
  userSettings: UserSettings
  from: Date
  to: Date
  accountId?: string | null
  account?: GetAccountsResponseType[number] | null
}

function StatsCards({
  from,
  to,
  userSettings,
  accountId,
  account,
}: StatsCardsProps) {
  const t = useTranslations('StatsCards')
  const statsQuery = useQuery<GetBalanceStatsResponseType>({
    queryKey: ['overview', 'stats', from, to, accountId],
    queryFn: () =>
      fetch(
        `/api/stats/balance?from=${DateToUTCDate(from)}&to=${DateToUTCDate(to)}${accountId ? `&accountId=${accountId}` : ''}`,
      ).then((res) => res.json()),
  })

  const currency = account?.currency ?? userSettings.currency
  const formatter = useMemo(() => GetFormatterForCurrency(currency), [currency])
  // no cartão, o que a pessoa tem para gastar é o limite, e não um depósito
  const limit =
    account?.type === 'CREDIT_CARD' ? (account.creditLimit ?? null) : null
  const opening = statsQuery.data?.opening || 0

  const income = statsQuery.data?.income || 0
  const expense = statsQuery.data?.expense || 0

  const balance = income - expense

  return (
    <div className="grid w-full gap-3 sm:grid-cols-3">
      <SkeletonWrapper isLoading={statsQuery.isFetching}>
        <StatCard
          formatter={formatter}
          value={limit ?? income}
          title={t(limit === null ? 'deposit' : 'cardLimit')}
          note={
            limit !== null
              ? income > 0
                ? t('cardIncome', { amount: formatter.format(income) })
                : undefined
              : opening > 0
                ? t('openingIncluded', { amount: formatter.format(opening) })
                : undefined
          }
          icon={
            <TrendingUp className="h-12 w-12 items-center rounded-lg bg-emerald-400/10 p-2 text-emerald-500" />
          }
        />
      </SkeletonWrapper>

      <SkeletonWrapper isLoading={statsQuery.isFetching}>
        <StatCard
          formatter={formatter}
          value={expense}
          title={t('withdrawal')}
          icon={
            <TrendingDown className="h-12 w-12 items-center rounded-lg bg-rose-400/10 p-2 text-rose-500" />
          }
        />
      </SkeletonWrapper>

      <SkeletonWrapper isLoading={statsQuery.isFetching}>
        <StatCard
          formatter={formatter}
          value={limit === null ? balance : (account?.availableCredit ?? 0)}
          title={t(
            limit === null
              ? 'wallet'
              : (account?.availableCredit ?? 0) < 0
                ? 'overLimit'
                : 'availableLimit',
          )}
          note={limit === null ? undefined : t('sinceStart')}
          icon={
            <Wallet className="h-12 w-12 items-center rounded-lg bg-primary/10 p-2 text-primary" />
          }
        />
      </SkeletonWrapper>
    </div>
  )
}

export default StatsCards

function StatCard({
  formatter,
  value,
  title,
  note,
  icon,
}: {
  formatter: Intl.NumberFormat
  icon: React.ReactNode
  title: string
  note?: string
  value: number
}) {
  const formatFn = useCallback(
    (value: number) => {
      return formatter.format(value)
    },
    [formatter],
  )

  return (
    <Card className="flex min-h-24 w-full min-w-0 items-center gap-2 p-3 lg:p-4">
      {icon}
      <div className="flex min-w-0 flex-col items-start">
        <p className="text-muted-foreground">{title}</p>
        <CountUp
          preserveValue
          redraw={false}
          end={value}
          decimals={2}
          formattingFn={formatFn}
          className="text-2xl"
        />
        {note && <p className="text-xs text-muted-foreground">{note}</p>}
      </div>
    </Card>
  )
}
