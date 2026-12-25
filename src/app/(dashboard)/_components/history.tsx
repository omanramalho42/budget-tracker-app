/* eslint-disable @typescript-eslint/no-explicit-any */
'use client'

import { useLocale, useTranslations } from 'next-intl'
import React, { useCallback, useMemo, useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import SkeletonWrapper from '@/components/skeleton-wrapper'

import HistoryPeriodSelector from './history-period-selector'

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import { UserSettings } from '@prisma/client'

import { useQuery } from '@tanstack/react-query'

import CountUp from 'react-countup'

import { GetFormatterForCurrency } from '@/lib/helpers'
import { Period, Timeframe } from '@/lib/types'
import { cn } from '@/lib/utils'

function History({ userSettings }: { userSettings: UserSettings }) {
  const t = useTranslations('History')
  const locale = useLocale()
  const [timeframe, setTimeframe] = useState<Timeframe>('month')
  const [period, setPeriod] = useState<Period>({
    month: new Date().getMonth(),
    year: new Date().getFullYear(),
  })

  const formatter = useMemo(() => {
    return GetFormatterForCurrency(userSettings.currency)
  }, [userSettings.currency])

  const historyDataQuery = useQuery({
    queryKey: ['overview', 'history', timeframe, period],
    queryFn: () =>
      fetch(
        `/api/history-data?timeframe=${timeframe}&year=${period.year}&month=${period.month}`,
      ).then((res) => res.json()),
  })

  const dataAvaliable =
    historyDataQuery.data && historyDataQuery.data.length > 0

  return (
    <section data-tour="home-history" className="min-w-0">
      <h2 className="text-2xl font-bold sm:text-3xl">{t('history')}</h2>
      <Card className="col-span-12 mt-2 w-full">
        <CardHeader className="gap-2 p-4 sm:p-6">
          <CardTitle className="flex flex-wrap items-center justify-between gap-3">
            <HistoryPeriodSelector
              period={period}
              setPeriod={setPeriod}
              timeframe={timeframe}
              setTimeframe={setTimeframe}
            />

            <div className="flex h-10 gap-2">
              <Badge
                variant={'outline'}
                className="flex items-center gap-2 text-sm"
              >
                <div className="h-4 w-4 rounded-full bg-emerald-500"></div>
                {t('deposits')}
              </Badge>
              <Badge
                variant={'outline'}
                className="flex items-center gap-2 text-sm"
              >
                <div className="h-4 w-4 rounded-full bg-rose-500"></div>
                {t('withdrawals')}
              </Badge>
            </div>
          </CardTitle>
        </CardHeader>
        <CardContent className="px-2 pb-4 sm:px-6">
          <SkeletonWrapper isLoading={historyDataQuery.isFetching}>
            {dataAvaliable && (
              <ResponsiveContainer width={'100%'} height={300}>
                <BarChart
                  height={300}
                  data={historyDataQuery.data}
                  barCategoryGap={5}
                >
                  <defs>
                    <linearGradient id="incomeBar" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0" stopColor="#10b981" stopOpacity="1" />
                      <stop offset="1" stopColor="#10b981" stopOpacity="0" />
                    </linearGradient>
                    <linearGradient id="expenseBar" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0" stopColor="#ef4444" stopOpacity="1" />
                      <stop offset="1" stopColor="#ef4444" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="5 5"
                    strokeOpacity={'0.2'}
                    vertical={false}
                  />
                  <XAxis
                    stroke="#888888"
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                    padding={{ left: 5, right: 5 }}
                    dataKey={(data) => {
                      const { year, month, day } = data
                      const date = new Date(year, month, day || 1)
                      if (timeframe === 'year') {
                        return date.toLocaleDateString(locale, {
                          month: 'long',
                        })
                      }
                      return date.toLocaleDateString(locale, {
                        day: '2-digit',
                      })
                    }}
                  />
                  <YAxis
                    stroke="#888888"
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Bar
                    dataKey={'income'}
                    label={t('deposit')}
                    fill="url(#incomeBar)"
                    radius={4}
                    className="cursor-pointer"
                  />
                  <Bar
                    dataKey={'expense'}
                    label={t('withdrawal')}
                    fill="url(#expenseBar)"
                    radius={4}
                    className="cursor-pointer"
                  />
                  <Tooltip
                    cursor={{ opacity: 0.1 }}
                    content={(props) => (
                      <CustomTooltip formatter={formatter} {...props} />
                    )}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}

            {!dataAvaliable && (
              <Card className="flex h-[300px] flex-col items-center justify-center bg-background p-4 text-center">
                {t('noDataForTheSelectedPeriod')}
                <p className="text-sm text-muted-foreground">
                  {t('trySelectingADifferentPeriodOr')}
                </p>
              </Card>
            )}
          </SkeletonWrapper>
        </CardContent>
      </Card>
    </section>
  )
}

export default History

// @typescript-eslint/no-explicit-any
export function CustomTooltip({
  active = false,
  payload = [],
  formatter,
}: {
  active?: boolean
  payload?: any[]
  formatter: Intl.NumberFormat | any
}) {
  const t = useTranslations('History')
  const locale = useLocale()
  if (!active || !payload || payload.length === 0) return null

  const data = payload[0].payload
  const { expense, income } = data

  return (
    <div className="max-w-[75vw] rounded border bg-background p-4">
      <TooltipRow
        formatter={formatter}
        label={t('withdrawal')}
        value={expense}
        bgColor="bg-red-500"
        textColor="text-red-500"
      />
      <TooltipRow
        formatter={formatter}
        label={t('deposit')}
        value={income}
        bgColor="bg-emerald-500"
        textColor="text-emerald-500"
      />
      <TooltipRow
        formatter={formatter}
        label={t('amount')}
        value={income - expense}
        bgColor="bg-gray-100"
        textColor="text-foreground"
      />
    </div>
  )
}

function TooltipRow({
  formatter,
  label,
  value,
  bgColor,
  textColor,
}: {
  formatter: Intl.NumberFormat
  label: string
  value: number
  bgColor: string
  textColor: string
}) {
  const formattingFn = useCallback(
    (value: number) => {
      return formatter.format(value)
    },
    [formatter],
  )

  return (
    <div className="flex items-center gap-2">
      <div className={cn('2-4 h-4 rounded-full', bgColor)} />
      <div className="flex w-full justify-between">
        <p className="text-sm text-muted-foreground">{label}</p>
        <div className={cn('text-sm font-bold', textColor)}>
          <CountUp
            preserveValue
            end={value}
            duration={0.5}
            decimals={0}
            formattingFn={formattingFn}
            className="text-sm"
          />
        </div>
      </div>
    </div>
  )
}
