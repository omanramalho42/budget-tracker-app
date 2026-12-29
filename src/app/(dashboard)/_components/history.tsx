/* eslint-disable @typescript-eslint/no-explicit-any */
'use client'

import { useLocale, useTranslations } from 'next-intl'
import React, { useCallback, useMemo, useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import SkeletonWrapper from '@/components/skeleton-wrapper'

import HistoryPeriodSelector from './history-period-selector'

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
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
import { useSelectedAccount } from '@/hooks/use-selected-account'
import { cn } from '@/lib/utils'

function History({ userSettings }: { userSettings: UserSettings }) {
  const t = useTranslations('History')
  const locale = useLocale()
  const { accountId, account } = useSelectedAccount()
  const [timeframe, setTimeframe] = useState<Timeframe>('month')
  const [chartType, setChartType] = useState<'bar' | 'area'>('bar')
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null)
  const [period, setPeriod] = useState<Period>({
    month: new Date().getMonth(),
    year: new Date().getFullYear(),
  })

  const formatter = useMemo(() => {
    return GetFormatterForCurrency(account?.currency ?? userSettings.currency)
  }, [account?.currency, userSettings.currency])

  const historyDataQuery = useQuery({
    queryKey: ['overview', 'history', timeframe, period, accountId],
    queryFn: () =>
      fetch(
        `/api/history-data?timeframe=${timeframe}&year=${period.year}&month=${period.month}${accountId ? `&accountId=${accountId}` : ''}`,
      ).then((res) => res.json()),
  })

  const dataAvaliable =
    historyDataQuery.data && historyDataQuery.data.length > 0
  const chartData = historyDataQuery.data ?? []
  const latestActivity = chartData.findLastIndex(
    (row: { income: number; expense: number }) =>
      row.income > 0 || row.expense > 0,
  )
  const highlightedIndex = hoveredIndex ?? latestActivity
  const axisLabel = (data: { year: number; month: number; day?: number }) => {
    const date = new Date(data.year, data.month, data.day || 1)
    return date.toLocaleDateString(
      locale,
      timeframe === 'year' ? { month: 'short' } : { day: '2-digit' },
    )
  }
  const compactNumber = new Intl.NumberFormat(locale, {
    notation: 'compact',
    maximumFractionDigits: 1,
  })

  return (
    <section data-tour="home-history" className="h-full min-w-0">
      <Card className="flex h-full w-full flex-col overflow-hidden border-border/80 shadow-sm dark:bg-[#16191d]">
        <CardHeader className="gap-2 p-4 sm:p-6">
          <h4 className="text-base font-semibold">{t('history')}</h4>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <HistoryPeriodSelector
              period={period}
              setPeriod={setPeriod}
              timeframe={timeframe}
              setTimeframe={setTimeframe}
            />

            <div className="flex flex-wrap items-center gap-2">
              <Tabs
                value={chartType}
                onValueChange={(value) => setChartType(value as 'bar' | 'area')}
              >
                <TabsList aria-label={t('chartType')}>
                  <TabsTrigger value="bar">{t('bars')}</TabsTrigger>
                  <TabsTrigger value="area">{t('area')}</TabsTrigger>
                </TabsList>
              </Tabs>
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
          </div>
        </CardHeader>
        <CardContent className="px-2 pb-4 sm:px-6">
          <SkeletonWrapper isLoading={historyDataQuery.isFetching}>
            {dataAvaliable && (
              <div
                role="region"
                aria-label={t('chartDescription')}
                tabIndex={
                  timeframe === 'month' && chartType === 'bar' ? 0 : undefined
                }
                className="overflow-x-auto rounded-xl bg-muted/20 px-1 py-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring dark:bg-[#111315] sm:px-3"
              >
                <div
                  className={
                    timeframe === 'month' && chartType === 'bar'
                      ? 'min-w-[800px]'
                      : 'min-w-0'
                  }
                >
                  <ResponsiveContainer width={'100%'} height={320}>
                    {chartType === 'bar' ? (
                      <BarChart
                        data={chartData}
                        barCategoryGap="12%"
                        barGap={2}
                        onMouseMove={(state: any) =>
                          setHoveredIndex(
                            typeof state?.activeTooltipIndex === 'number'
                              ? state.activeTooltipIndex
                              : null,
                          )
                        }
                        onMouseLeave={() => setHoveredIndex(null)}
                        accessibilityLayer
                      >
                        <CartesianGrid
                          strokeDasharray="3 5"
                          stroke="currentColor"
                          strokeOpacity={0.15}
                          vertical={false}
                        />
                        <XAxis
                          stroke="currentColor"
                          opacity={0.55}
                          fontSize={12}
                          tickLine={false}
                          axisLine={false}
                          padding={{ left: 5, right: 5 }}
                          dataKey={axisLabel}
                        />
                        <YAxis
                          stroke="currentColor"
                          opacity={0.55}
                          fontSize={12}
                          tickLine={false}
                          axisLine={false}
                          tickFormatter={(value: number) =>
                            compactNumber.format(value)
                          }
                          width={44}
                        />
                        <Bar
                          dataKey={'income'}
                          name={t('deposit')}
                          fill="#10b981"
                          radius={[5, 5, 0, 0]}
                          maxBarSize={30}
                        >
                          {chartData.map((_: unknown, index: number) => (
                            <Cell
                              key={`income-${index}`}
                              fillOpacity={
                                index === highlightedIndex ? 1 : 0.78
                              }
                            />
                          ))}
                        </Bar>
                        <Bar
                          dataKey={'expense'}
                          name={t('withdrawal')}
                          fill="#f43f5e"
                          radius={[5, 5, 0, 0]}
                          maxBarSize={30}
                        >
                          {chartData.map((_: unknown, index: number) => (
                            <Cell
                              key={`expense-${index}`}
                              fillOpacity={
                                index === highlightedIndex ? 1 : 0.78
                              }
                            />
                          ))}
                        </Bar>
                        <Tooltip
                          cursor={{ fill: 'currentColor', fillOpacity: 0.08 }}
                          content={(props) => (
                            <CustomTooltip formatter={formatter} {...props} />
                          )}
                        />
                      </BarChart>
                    ) : (
                      <AreaChart data={chartData} accessibilityLayer>
                        <defs>
                          <linearGradient
                            id="historyIncomeArea"
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="1"
                          >
                            <stop
                              offset="0"
                              stopColor="#10b981"
                              stopOpacity={0.38}
                            />
                            <stop
                              offset="1"
                              stopColor="#10b981"
                              stopOpacity={0}
                            />
                          </linearGradient>
                          <linearGradient
                            id="historyExpenseArea"
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="1"
                          >
                            <stop
                              offset="0"
                              stopColor="#f43f5e"
                              stopOpacity={0.28}
                            />
                            <stop
                              offset="1"
                              stopColor="#f43f5e"
                              stopOpacity={0}
                            />
                          </linearGradient>
                        </defs>
                        <CartesianGrid
                          strokeDasharray="3 5"
                          stroke="currentColor"
                          strokeOpacity={0.15}
                          vertical={false}
                        />
                        <XAxis
                          dataKey={axisLabel}
                          stroke="currentColor"
                          opacity={0.55}
                          fontSize={12}
                          tickLine={false}
                          axisLine={false}
                          minTickGap={16}
                        />
                        <YAxis
                          stroke="currentColor"
                          opacity={0.55}
                          fontSize={12}
                          tickLine={false}
                          axisLine={false}
                          tickFormatter={(value: number) =>
                            compactNumber.format(value)
                          }
                          width={44}
                        />
                        <Area
                          type="monotone"
                          dataKey="income"
                          name={t('deposit')}
                          stroke="#10b981"
                          strokeWidth={2.5}
                          fill="url(#historyIncomeArea)"
                          activeDot={{ r: 5 }}
                        />
                        <Area
                          type="monotone"
                          dataKey="expense"
                          name={t('withdrawal')}
                          stroke="#f43f5e"
                          strokeWidth={2.5}
                          fill="url(#historyExpenseArea)"
                          activeDot={{ r: 5 }}
                        />
                        <Tooltip
                          cursor={{
                            stroke: 'currentColor',
                            strokeOpacity: 0.4,
                          }}
                          content={(props) => (
                            <CustomTooltip formatter={formatter} {...props} />
                          )}
                        />
                      </AreaChart>
                    )}
                  </ResponsiveContainer>
                </div>
              </div>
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
  if (!active || !payload || payload.length === 0) return null

  const data = payload[0].payload
  const { expense, income } = data

  return (
    <div className="max-w-[75vw] space-y-1 rounded-xl border bg-popover p-3 text-popover-foreground shadow-xl">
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
      <div className={cn('h-2.5 w-2.5 shrink-0 rounded-full', bgColor)} />
      <div className="flex w-full justify-between">
        <p className="text-sm text-muted-foreground">{label}</p>
        <div className={cn('text-sm font-bold', textColor)}>
          <CountUp
            preserveValue
            end={value}
            duration={0.5}
            decimals={2}
            formattingFn={formattingFn}
            className="text-sm"
          />
        </div>
      </div>
    </div>
  )
}
