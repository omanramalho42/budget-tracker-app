'use client'

import { useTranslations } from 'next-intl'

import { useCategoryName } from '@/hooks/use-category-name'
import React, { useMemo } from 'react'

import { UserSettings } from '@prisma/client'
import { useQuery } from '@tanstack/react-query'

import { GetCategoriesStatsResponseType } from '@/app/api/stats/categories/route'

import SkeletonWrapper from '@/components/skeleton-wrapper'
import { Card, CardHeader, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { ScrollArea } from '@/components/ui/scroll-area'

import { DateToUTCDate, GetFormatterForCurrency } from '@/lib/helpers'
import { TransactionType } from '@/lib/types'

interface CategoriesCardsProps {
  userSettings: UserSettings
  from: Date
  to: Date
  accountId?: string | null
  compact?: boolean
}

function CategoriesStats({
  from,
  to,
  userSettings,
  accountId,
  compact = false,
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
    <div
      className={
        compact ? 'grid w-full gap-4' : 'grid w-full gap-4 md:grid-cols-2'
      }
    >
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
  const t = useTranslations('CategoriesStats')
  const categoryName = useCategoryName()
  const tType = useTranslations('TransactionType')
  const filteredData = data.filter((item) => item.type === type)
  const total = filteredData.reduce(
    (acc, total) => acc + (total._sum?.amount || 0),
    0,
  )

  return (
    <Card className="h-80 w-full min-w-0">
      <CardHeader>
        <CardTitle className="grid grid-flow-row justify-between gap-2 text-muted-foreground md:grid-flow-col">
          {type === 'income' ? t('deposits') : t('withdrawals')}
        </CardTitle>
      </CardHeader>

      <div className="flex items-center justify-between gap-2 p-4">
        {filteredData.length === 0 && (
          <div className="flex h-60 w-full flex-col items-center justify-center text-center">
            {t('noDataForTheSelectedPeriod')}
            <p className="text-sm text-muted-foreground">
              {t('tryAnotherPeriod')} {tType(`${type}Plural`)}
            </p>
          </div>
        )}
      </div>

      {filteredData.length > 0 && (
        <ScrollArea className="h-52 w-full px-4">
          <div className="flex w-full flex-col gap-4 p-4">
            {filteredData.map((item) => {
              const amount = item._sum.amount || 0
              const percentage = (amount * 100) / (total || amount)

              return (
                <div key={item.category?.id} className="flex flex-col">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center text-gray-400">
                      {item.category?.icon}{' '}
                      {categoryName(item.category?.name ?? '')}
                      <span className="ml-2 text-xs text-muted-foreground">
                        ({percentage.toFixed(0)} %)
                      </span>
                    </span>

                    <span className="text-sm text-gray-400">
                      {formatter.format(amount)}
                    </span>
                  </div>

                  <Progress
                    value={percentage}
                    indicator={
                      type === 'income' ? 'bg-emerald-500' : 'bg-rose-500'
                    }
                  />
                </div>
              )
            })}
          </div>
        </ScrollArea>
      )}
    </Card>
  )
}
