/* eslint-disable @typescript-eslint/no-explicit-any */
'use client'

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

const compactFormatter = new Intl.NumberFormat('pt-BR', {
  notation: 'compact',
  maximumFractionDigits: 1,
})

function History({ userSettings }: { userSettings: UserSettings }) {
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
    <section className="w-full">
      <h2 className="mt-8 text-2xl font-bold sm:mt-12 sm:text-3xl">
        Histórico
      </h2>

      <Card className="mt-2 w-full">
        <CardHeader className="gap-2 p-4 sm:p-6">
          <CardTitle className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <HistoryPeriodSelector
              period={period}
              setPeriod={setPeriod}
              timeframe={timeframe}
              setTimeframe={setTimeframe}
            />

            <div className="flex flex-wrap gap-2">
              <Badge
                variant={'outline'}
                className="flex items-center gap-2 text-sm"
              >
                <div className="h-3 w-3 shrink-0 rounded-full bg-emerald-500 sm:h-4 sm:w-4"></div>
                Depósitos
              </Badge>
              <Badge
                variant={'outline'}
                className="flex items-center gap-2 text-sm"
              >
                <div className="h-3 w-3 shrink-0 rounded-full bg-rose-500 sm:h-4 sm:w-4"></div>
                Retiradas
              </Badge>
            </div>
          </CardTitle>
        </CardHeader>

        <CardContent className="px-2 pb-4 sm:px-6 sm:pb-6">
          <SkeletonWrapper isLoading={historyDataQuery.isFetching}>
            {dataAvaliable && (
              <ResponsiveContainer width={'100%'} height={300}>
                <BarChart data={historyDataQuery.data} barCategoryGap={5}>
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
                    minTickGap={8}
                    padding={{ left: 5, right: 5 }}
                    dataKey={(data) => {
                      const { year, month, day } = data
                      const date = new Date(year, month, day || 1)
                      if (timeframe === 'year') {
                        return date.toLocaleDateString('pt-BR', {
                          month: 'short',
                        })
                      }
                      return date.toLocaleDateString('pt-BR', {
                        day: '2-digit',
                      })
                    }}
                  />
                  <YAxis
                    stroke="#888888"
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                    width={45}
                    tickFormatter={(v) => compactFormatter.format(v)}
                  />
                  <Bar
                    dataKey={'income'}
                    label="Depósito"
                    fill="url(#incomeBar)"
                    radius={4}
                    className="cursor-pointer"
                  />
                  <Bar
                    dataKey={'expense'}
                    label="Retirada"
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
                Nenhuma informação para o período selecionado
                <p className="text-sm text-muted-foreground">
                  Tente selecionar um período diferente ou adicionar uma nova
                  transação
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

export function CustomTooltip({
  active = false,
  payload = [],
  formatter,
}: {
  active?: boolean
  payload?: any[]
  formatter: Intl.NumberFormat | any
}) {
  if (!active || !payload || payload.length === 0) return null

  const data = payload[0].payload
  const { expense, income } = data

  return (
    <div className="w-max min-w-[200px] max-w-[calc(100vw-3rem)] rounded border bg-background p-3 sm:min-w-[300px] sm:p-4">
      <TooltipRow
        formatter={formatter}
        label="Retirada"
        value={expense}
        bgColor="bg-red-500"
        textColor="text-red-500"
      />
      <TooltipRow
        formatter={formatter}
        label="Depósito"
        value={income}
        bgColor="bg-emerald-500"
        textColor="text-emerald-500"
      />
      <TooltipRow
        formatter={formatter}
        label="Valor"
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
      <div className={cn('h-4 w-4 shrink-0 rounded-full', bgColor)} />
      <div className="flex w-full justify-between gap-4">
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