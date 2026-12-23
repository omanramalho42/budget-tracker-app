import React, { useMemo } from 'react'

import { UserSettings } from '@prisma/client'
import { useQuery } from '@tanstack/react-query'

import { GetBalanceStatsResponseType } from '@/app/api/stats/balance/route'

import SkeletonWrapper from '@/components/skeleton-wrapper'
import { Card } from '@/components/ui/card'

import { DateToUTCDate, GetFormatterForCurrency } from '@/lib/helpers'
import { cn } from '@/lib/utils'

import { TrendingDown, TrendingUp, Wallet } from 'lucide-react'

interface StatsCardsProps {
  userSettings: UserSettings
  from: Date
  to: Date
  accountId?: string | null
}

function StatsCards({ from, to, userSettings, accountId }: StatsCardsProps) {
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
    <div className="grid w-full gap-2 min-[360px]:grid-cols-2 sm:grid-cols-3 sm:gap-3">
      <div className="min-w-0 min-[360px]:col-span-2 sm:col-span-1">
        <SkeletonWrapper isLoading={statsQuery.isFetching}>
          <StatCard
            formatter={formatter}
            value={balance}
            title="Carteira"
            featured
            icon={
              <Wallet
                aria-hidden="true"
                className="size-9 shrink-0 rounded-lg bg-violet-500/15 p-2 text-violet-800 dark:text-violet-200"
              />
            }
          />
        </SkeletonWrapper>
      </div>
      <SkeletonWrapper isLoading={statsQuery.isFetching}>
        <StatCard
          formatter={formatter}
          value={income}
          title="Depósitos"
          icon={
            <TrendingUp
              aria-hidden="true"
              className="size-9 shrink-0 rounded-lg bg-emerald-500/15 p-2 text-emerald-800 dark:text-emerald-300"
            />
          }
        />
      </SkeletonWrapper>

      <SkeletonWrapper isLoading={statsQuery.isFetching}>
        <StatCard
          formatter={formatter}
          value={expense}
          title="Retiradas"
          icon={
            <TrendingDown
              aria-hidden="true"
              className="size-9 shrink-0 rounded-lg bg-rose-500/15 p-2 text-rose-800 dark:text-rose-300"
            />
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
  featured,
}: {
  formatter: Intl.NumberFormat
  icon: React.ReactNode
  title: string
  value: number
  featured?: boolean
}) {
  return (
    <Card
      className={cn(
        'flex h-full min-h-28 w-full min-w-0 flex-col justify-between gap-2 rounded-2xl p-3 sm:p-4',
        featured &&
          'border-violet-300 bg-violet-100 dark:border-violet-400/35 dark:bg-[#221b3b]',
      )}
    >
      <div className="flex items-center gap-2">
        {icon}
        <p className="text-sm font-medium text-muted-foreground">{title}</p>
      </div>
      <p className="break-words text-xl font-bold tabular-nums tracking-tight sm:text-2xl">
        {formatter.format(value)}
      </p>
    </Card>
  )
}
