import { useTranslations } from 'next-intl'
import React, { useCallback, useMemo } from 'react'

import { UserSettings } from '@prisma/client'
import { useQuery } from '@tanstack/react-query'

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
}

function StatsCards({ from, to, userSettings, accountId }: StatsCardsProps) {
  const t = useTranslations('StatsCards')
  const statsQuery = useQuery<GetBalanceStatsResponseType>({
    queryKey: ['overview', 'stats', from, to, accountId],
    queryFn: () =>
      fetch(
        `/api/stats/balance?from=${DateToUTCDate(from)}&to=${DateToUTCDate(to)}${accountId ? `&accountId=${accountId}` : ''}`,
      ).then((res) => res.json()),
  })

  const formatter = useMemo(() => {
    return GetFormatterForCurrency(userSettings.currency)
  }, [userSettings.currency])

  const income = statsQuery.data?.income || 0
  const expense = statsQuery.data?.expense || 0

  const balance = income - expense

  return (
    <div className="grid w-full gap-3 sm:grid-cols-3">
      <SkeletonWrapper isLoading={statsQuery.isFetching}>
        <StatCard
          formatter={formatter}
          value={income}
          title={t('deposit')}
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
          value={balance}
          title={t('wallet')}
          icon={
            <Wallet className="h-12 w-12 items-center rounded-lg bg-violet-400/10 p-2 text-violet-500" />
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
  icon,
}: {
  formatter: Intl.NumberFormat
  icon: React.ReactNode
  title: string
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
      </div>
    </Card>
  )
}
