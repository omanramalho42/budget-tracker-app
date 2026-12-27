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
  const t = useTranslations('CategoriesStats')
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

  const cards = (
    <>
      <SkeletonWrapper isLoading={statsQuery.isFetching}>
        <CategoriesCard
          formatter={formatter}
          type="income"
          data={statsQuery.data || []}
          compact={compact}
        />
      </SkeletonWrapper>
      <SkeletonWrapper isLoading={statsQuery.isFetching}>
        <CategoriesCard
          formatter={formatter}
          type="expanse"
          data={statsQuery.data || []}
          compact={compact}
        />
      </SkeletonWrapper>
    </>
  )

  if (compact) {
    return (
      <Card className="h-full min-w-0 rounded-2xl border-border/70 bg-card/90 p-4 sm:p-6">
        <h4 className="mb-2 font-semibold">{t('distribution')}</h4>
        <div className="grid gap-2">{cards}</div>
      </Card>
    )
  }

  return <div className="grid w-full gap-4 md:grid-cols-2">{cards}</div>
}

export default CategoriesStats

function CategoriesCard({
  formatter,
  type,
  data,
  compact = false,
}: {
  formatter: Intl.NumberFormat
  data: GetCategoriesStatsResponseType
  type: TransactionType
  compact?: boolean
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
    <Card
      className={
        compact
          ? 'min-w-0 border-0 bg-transparent shadow-none'
          : 'h-80 w-full min-w-0'
      }
    >
      <CardHeader className={compact ? 'px-0 py-2' : undefined}>
        <CardTitle className="grid grid-flow-row justify-between gap-2 text-muted-foreground md:grid-flow-col">
          {type === 'income' ? t('deposits') : t('withdrawals')}
        </CardTitle>
      </CardHeader>

      <div
        className={
          compact
            ? 'flex items-center justify-between gap-2'
            : 'flex items-center justify-between gap-2 p-4'
        }
      >
        {filteredData.length === 0 && (
          <div
            className={
              compact
                ? 'flex w-full flex-col py-3 text-sm text-muted-foreground'
                : 'flex h-60 w-full flex-col items-center justify-center text-center'
            }
          >
            {t('noDataForTheSelectedPeriod')}
            <p className="text-sm text-muted-foreground">
              {t('tryAnotherPeriod')} {tType(`${type}Plural`)}
            </p>
          </div>
        )}
      </div>

      {filteredData.length > 0 && (
        <ScrollArea
          className={compact ? 'max-h-52 w-full' : 'h-52 w-full px-4'}
        >
          <div
            className={
              compact
                ? 'flex w-full flex-col gap-3 py-2'
                : 'flex w-full flex-col gap-4 p-4'
            }
          >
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
