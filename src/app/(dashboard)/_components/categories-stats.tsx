'use client'

import React, { useMemo } from 'react'

import { UserSettings } from '@prisma/client'
import { useQuery } from '@tanstack/react-query'

import { GetCategoriesStatsResponseType } from '@/app/api/stats/categories/route'

import SkeletonWrapper from '@/components/skeleton-wrapper'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react'

import { DateToUTCDate, GetFormatterForCurrency } from '@/lib/helpers'
import { TransactionType } from '@/lib/types'

interface CategoriesCardsProps {
  userSettings: UserSettings
  from: Date
  to: Date
  accountId?: string | null
}

function CategoriesStats({
  from,
  to,
  userSettings,
  accountId,
}: CategoriesCardsProps) {
  const statsQuery = useQuery<GetCategoriesStatsResponseType>({
    queryKey: ['overview', 'stats', 'categories', from, to, accountId],
    queryFn: () =>
      fetch(
        `/api/stats/categories?from=${DateToUTCDate(from)}&to=${DateToUTCDate(to)}${accountId ? `&accountId=${accountId}` : ''}`,
      ).then((res) => res.json()),
  })

  const formatter = useMemo(() => {
    return GetFormatterForCurrency(userSettings.currency)
  }, [userSettings.currency])

  return (
    <div className="grid w-full gap-4 md:grid-cols-2">
      <SkeletonWrapper isLoading={statsQuery.isFetching}>
        <CategoriesCard
          formatter={formatter}
          type={'income'}
          data={statsQuery.data || []}
        />
      </SkeletonWrapper>
      <SkeletonWrapper isLoading={statsQuery.isFetching}>
        <CategoriesCard
          formatter={formatter}
          type={'expanse'}
          data={statsQuery.data || []}
        />
      </SkeletonWrapper>
    </div>
  )
}

export default CategoriesStats

function CategoriesCard({
  formatter,
  type,
  data,
}: {
  formatter: Intl.NumberFormat
  data: GetCategoriesStatsResponseType
  type: TransactionType
}) {
  const filteredData = data.filter((item) => item.type === type)
  const total = filteredData.reduce(
    (acc, total) => acc + (total._sum?.amount || 0),
    0,
  )
  const isIncome = type === 'income'
  const Icon = isIncome ? ArrowDownLeft : ArrowUpRight

  return (
    <Card className="h-full w-full min-w-0 rounded-2xl">
      <CardHeader className="p-4 sm:px-5">
        <h3 className="flex items-center gap-2 font-semibold">
          <Icon aria-hidden="true" className="size-4 text-muted-foreground" />
          {isIncome ? 'Depósitos por categoria' : 'Retiradas por categoria'}
        </h3>
      </CardHeader>

      <CardContent className="px-4 pb-4 sm:px-5 sm:pb-5">
        {filteredData.length === 0 ? (
          <p className="rounded-xl bg-muted/50 px-4 py-5 text-sm text-muted-foreground">
            {isIncome
              ? 'Nenhum depósito no período.'
              : 'Nenhuma retirada no período.'}
          </p>
        ) : (
          <ul className="space-y-4">
            {filteredData.map((item) => {
              const amount = item._sum.amount || 0
              const percentage = total ? (amount * 100) / total : 0
              const name = item.category?.name ?? 'Sem categoria'

              return (
                <li
                  key={item.category?.id ?? 'uncategorized'}
                  className="space-y-2"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-sm">
                    <span className="min-w-0 break-words font-medium">
                      <span aria-hidden="true">{item.category?.icon} </span>
                      {name}
                    </span>
                    <span className="font-semibold tabular-nums">
                      {formatter.format(amount)}
                      <span className="ml-2 font-normal text-muted-foreground">
                        ({percentage.toFixed(0)}%)
                      </span>
                    </span>
                  </div>

                  <Progress
                    aria-hidden="true"
                    className="h-2"
                    value={percentage}
                    indicator={
                      type === 'income' ? 'bg-emerald-500' : 'bg-rose-500'
                    }
                  />
                </li>
              )
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
