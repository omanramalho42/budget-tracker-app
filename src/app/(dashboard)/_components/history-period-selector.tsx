import { useLocale, useTranslations } from 'next-intl'
import React from 'react'
import { useQuery } from '@tanstack/react-query'

import { GetHistoryPeriodsResponseType } from '@/app/api/history-periods/route'

import SkeletonWrapper from '@/components/skeleton-wrapper'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'

import { Period, Timeframe } from '@/lib/types'

interface HistoryPeriodSelectorProps {
  period: Period
  setPeriod: (period: Period) => void
  timeframe: Timeframe
  setTimeframe: (timeframe: Timeframe) => void
}

function HistoryPeriodSelector({
  period,
  setPeriod,
  setTimeframe,
  timeframe,
}: HistoryPeriodSelectorProps) {
  const t = useTranslations('HistoryPeriodSelector')
  const historyPeriods = useQuery<GetHistoryPeriodsResponseType>({
    queryKey: ['overview', 'history', 'periods'],
    queryFn: () => fetch(`/api/history-periods`).then((res) => res.json()),
  })

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <SkeletonWrapper isLoading={historyPeriods.isFetching} fullWidth={false}>
        <Tabs
          value={timeframe}
          onValueChange={(value) => setTimeframe(value as Timeframe)}
        >
          <TabsList>
            <TabsTrigger value="year">{t('year')}</TabsTrigger>
            <TabsTrigger value="month">{t('month')}</TabsTrigger>
          </TabsList>
        </Tabs>
      </SkeletonWrapper>
      <div className="flex flex-wrap items-center gap-2">
        <SkeletonWrapper
          isLoading={historyPeriods.isFetching}
          fullWidth={false}
        >
          <YearSelector
            period={period}
            setPeriod={setPeriod}
            years={historyPeriods.data || []}
          />
        </SkeletonWrapper>
        {timeframe === 'month' && (
          <SkeletonWrapper
            isLoading={historyPeriods.isFetching}
            fullWidth={false}
          >
            <MonthSelector period={period} setPeriod={setPeriod} />
          </SkeletonWrapper>
        )}
      </div>
    </div>
  )
}

export default HistoryPeriodSelector

function YearSelector({
  period,
  setPeriod,
  years,
}: {
  period: Period
  setPeriod: (period: Period) => void
  years: GetHistoryPeriodsResponseType
}) {
  return (
    <Select
      value={period.year.toString()}
      onValueChange={(value) => {
        setPeriod({
          month: period.month,
          year: parseInt(value),
        })
      }}
    >
      <SelectTrigger className="w-28 sm:w-36">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {years.map((year) => (
          <SelectItem key={year} value={year.toString()}>
            {year}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

function MonthSelector({
  period,
  setPeriod,
}: {
  period: Period
  setPeriod: (period: Period) => void
}) {
  const locale = useLocale()
  return (
    <Select
      value={period.month.toString()}
      onValueChange={(value) => {
        setPeriod({
          year: period.year,
          month: parseInt(value),
        })
      }}
    >
      <SelectTrigger className="w-[180px]">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((month) => {
          const monthStr = new Date(period.year, month, 1).toLocaleString(
            locale,
            { month: 'long' },
          )

          return (
            <SelectItem key={month} value={month.toString()}>
              {monthStr}
            </SelectItem>
          )
        })}
      </SelectContent>
    </Select>
  )
}
