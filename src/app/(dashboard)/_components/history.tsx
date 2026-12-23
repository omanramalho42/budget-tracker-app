'use client'

import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ChevronDown } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { UserSettings } from '@prisma/client'

import type { GetHistoryDataResponseType } from '@/app/api/history-data/route'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { GetFormatterForCurrency } from '@/lib/helpers'
import type { Period, Timeframe } from '@/lib/types'
import HistoryPeriodSelector from './history-period-selector'

export default function History({
  userSettings,
}: {
  userSettings: UserSettings
}) {
  const [timeframe, setTimeframe] = useState<Timeframe>('month')
  const [period, setPeriod] = useState<Period>({
    month: new Date().getMonth(),
    year: new Date().getFullYear(),
  })

  const formatter = useMemo(
    () => GetFormatterForCurrency(userSettings.currency),
    [userSettings.currency],
  )

  const historyQuery = useQuery<GetHistoryDataResponseType>({
    queryKey: ['overview', 'history', timeframe, period],
    queryFn: async () => {
      const params = new URLSearchParams({
        timeframe,
        year: String(period.year),
        month: String(period.month),
      })
      const response = await fetch('/api/history-data?' + params)
      if (!response.ok)
        throw new Error('Não foi possível carregar o histórico.')
      return response.json()
    },
  })

  const rows = historyQuery.data ?? []
  const formatPeriod = (
    { year, month, day }: (typeof rows)[number],
    short = false,
  ) =>
    new Date(year, month, day ?? 1).toLocaleDateString(
      'pt-BR',
      timeframe === 'year'
        ? { month: short ? 'short' : 'long' }
        : short
          ? { day: '2-digit' }
          : { day: '2-digit', month: '2-digit' },
    )

  return (
    <section aria-labelledby="history-title" className="min-w-0 space-y-4">
      <h2
        id="history-title"
        className="text-2xl font-bold tracking-tight sm:text-3xl"
      >
        Histórico
      </h2>
      <Card className="w-full rounded-2xl">
        <CardHeader className="flex flex-col gap-3 space-y-0 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
          <HistoryPeriodSelector
            period={period}
            setPeriod={setPeriod}
            timeframe={timeframe}
            setTimeframe={setTimeframe}
          />
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm font-medium">
            <li className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="size-2.5 rounded-full bg-emerald-600 dark:bg-emerald-400"
              />
              Depósitos
            </li>
            <li className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="size-2.5 rounded-full bg-rose-600 dark:bg-rose-400"
              />
              Retiradas
            </li>
          </ul>
        </CardHeader>
        <CardContent
          className="px-3 pb-4 sm:px-5 sm:pb-5"
          aria-busy={historyQuery.isPending}
        >
          {historyQuery.isPending && (
            <Skeleton className="h-60 w-full motion-reduce:animate-none" />
          )}
          {historyQuery.isError && (
            <p
              role="status"
              className="rounded-xl bg-muted/50 p-4 text-sm text-muted-foreground"
            >
              Não foi possível carregar o histórico.
            </p>
          )}
          {historyQuery.isSuccess && rows.length === 0 && (
            <p className="rounded-xl bg-muted/50 p-4 text-sm text-muted-foreground">
              Nenhuma movimentação no período selecionado.
            </p>
          )}
          {rows.length > 0 && (
            <>
              <div aria-hidden="true" className="h-60 min-w-0 sm:h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={rows} barGap={1} maxBarSize={22}>
                    <CartesianGrid
                      stroke="hsl(var(--border))"
                      strokeDasharray="4 4"
                      vertical={false}
                    />
                    <XAxis
                      dataKey={(row: (typeof rows)[number]) =>
                        formatPeriod(row, true)
                      }
                      tick={{
                        fill: 'hsl(var(--muted-foreground))',
                        fontSize: 12,
                      }}
                      tickLine={false}
                      axisLine={false}
                      minTickGap={12}
                    />
                    <YAxis
                      width={42}
                      tick={{
                        fill: 'hsl(var(--muted-foreground))',
                        fontSize: 12,
                      }}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(value: number) =>
                        value.toLocaleString('pt-BR', { notation: 'compact' })
                      }
                    />
                    <Bar
                      dataKey="income"
                      name="Depósitos"
                      radius={[3, 3, 0, 0]}
                      isAnimationActive={false}
                      className="fill-emerald-600 dark:fill-emerald-400"
                    />
                    <Bar
                      dataKey="expense"
                      name="Retiradas"
                      radius={[3, 3, 0, 0]}
                      isAnimationActive={false}
                      className="fill-rose-600 dark:fill-rose-400"
                    />
                    <Tooltip
                      cursor={{ fill: 'hsl(var(--muted))', opacity: 0.5 }}
                      contentStyle={{
                        background: 'hsl(var(--card))',
                        borderColor: 'hsl(var(--border))',
                        borderRadius: 12,
                      }}
                      itemStyle={{ color: 'hsl(var(--card-foreground))' }}
                      formatter={(value: number) => formatter.format(value)}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <details className="group mt-2 rounded-xl border">
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-xl px-3 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-600 dark:focus-visible:outline-violet-300 [&::-webkit-details-marker]:hidden">
                  Ver valores em tabela
                  <ChevronDown
                    aria-hidden="true"
                    className="size-4 group-open:rotate-180"
                  />
                </summary>
                <table className="w-full border-t text-left text-xs sm:text-sm">
                  <caption className="sr-only">
                    Movimentações do período selecionado
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col" className="p-2">
                        {timeframe === 'year' ? 'Mês' : 'Dia'}
                      </th>
                      <th scope="col" className="p-2 text-right">
                        Depósitos
                      </th>
                      <th scope="col" className="p-2 text-right">
                        Retiradas
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row.day ?? row.month} className="border-t">
                        <th scope="row" className="p-2 font-medium">
                          {formatPeriod(row)}
                        </th>
                        <td className="p-2 text-right tabular-nums">
                          {formatter.format(row.income)}
                        </td>
                        <td className="p-2 text-right tabular-nums">
                          {formatter.format(row.expense)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
            </>
          )}
        </CardContent>
      </Card>
    </section>
  )
}
