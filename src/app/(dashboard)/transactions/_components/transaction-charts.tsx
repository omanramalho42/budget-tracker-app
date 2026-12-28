'use client'

import { useEffect, useMemo, useState } from 'react'
import { ChartColumn, ChevronDown } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts'

import { Button } from '@/components/ui/button'
import { ChartContainer, ChartTooltip } from '@/components/ui/chart'
import { useCategoryName } from '@/hooks/use-category-name'
import {
  flowOverTime,
  spendByCategory,
  totalsOf,
  type ChartRow,
  type FlowPoint,
  type Step,
} from '@/lib/transaction-view'
import { cn } from '@/lib/utils'

const HIDDEN_KEY = '@transactions-charts-hidden'
// verde e vermelho que quem não distingue bem as duas cores ainda separa
const COLORS = {
  income: { light: '#0d9488', dark: '#059669' },
  expense: { light: '#e11d48', dark: '#f43f5e' },
}
const SWATCH = {
  income: 'bg-[#0d9488] dark:bg-[#059669]',
  expense: 'bg-[#e11d48] dark:bg-[#f43f5e]',
}

/** Entradas, gastos e categorias do que está filtrado na lista. */
export function TransactionCharts({
  rows,
  from,
  to,
  money,
}: {
  rows: ChartRow[]
  /** AAAA-MM-DD */
  from: string
  to: string
  money: (value: number) => string
}) {
  const t = useTranslations('TransactionCharts')
  const [open, setOpen] = useState(true)
  useEffect(() => {
    try {
      if (localStorage.getItem(HIDDEN_KEY)) setOpen(false)
    } catch {
      // sem acesso ao armazenamento, começa aberto
    }
  }, [])
  const toggle = () => {
    setOpen(!open)
    try {
      if (open) localStorage.setItem(HIDDEN_KEY, '1')
      else localStorage.removeItem(HIDDEN_KEY)
    } catch {
      // vale só nesta visita
    }
  }
  const totals = useMemo(() => totalsOf(rows), [rows])
  const flow = useMemo(() => flowOverTime(rows, from, to), [rows, from, to])
  const spend = useMemo(() => spendByCategory(rows), [rows])
  const empty = !totals.income && !totals.expense

  return (
    <section
      aria-labelledby="transaction-charts"
      className="my-4 rounded-xl border border-border/80 bg-card shadow-sm"
    >
      <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5">
        <div className="min-w-0">
          <h2
            id="transaction-charts"
            className="flex items-center gap-2 font-semibold"
          >
            <ChartColumn aria-hidden className="size-4 text-primary" />
            {t('title')}
          </h2>
          <p className="text-xs text-muted-foreground">{t('description')}</p>
        </div>
        <Button
          type="button"
          variant="ghost"
          className="h-11 shrink-0 gap-1.5 px-3"
          aria-expanded={open}
          aria-controls="transaction-charts-content"
          onClick={toggle}
        >
          {t(open ? 'hide' : 'show')}
          <ChevronDown
            aria-hidden
            className={cn('size-4 transition', open && 'rotate-180')}
          />
        </Button>
      </div>
      {open && (
        <div
          id="transaction-charts-content"
          className="space-y-5 border-t px-4 py-4 sm:px-5"
        >
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
            {(['income', 'expense', 'balance'] as const).map((name) => (
              <div
                key={name}
                className={cn(
                  'min-w-0',
                  name === 'balance' && 'max-sm:col-span-2',
                )}
              >
                <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  {name !== 'balance' && (
                    <span
                      aria-hidden
                      className={cn('size-2.5 rounded-sm', SWATCH[name])}
                    />
                  )}
                  {t(name)}
                </dt>
                <dd className="mt-0.5 break-words text-lg font-semibold sm:text-xl">
                  {money(totals[name])}
                </dd>
              </div>
            ))}
          </dl>
          {empty ? (
            <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
              {t('empty')}
            </p>
          ) : (
            <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
              <Flow {...flow} money={money} />
              <Categories spend={spend} money={money} />
            </div>
          )}
        </div>
      )}
    </section>
  )
}

const day = (value: string) => new Date(`${value}T00:00:00Z`)

function usePointName(step: Step) {
  const locale = useLocale()
  const format = (value: string, options: Intl.DateTimeFormatOptions) =>
    day(value)
      .toLocaleDateString(locale, { timeZone: 'UTC', ...options })
      .replace('.', '')
  const short: Intl.DateTimeFormatOptions = { day: '2-digit', month: '2-digit' }
  return {
    tick: (value: string) =>
      format(value, step === 'month' ? { month: 'short' } : short),
    full: ({ from, to }: FlowPoint) =>
      step === 'month'
        ? format(from, { month: 'long', year: 'numeric' })
        : from === to
          ? format(from, { ...short, weekday: 'short' })
          : `${format(from, short)} – ${format(to, short)}`,
  }
}

function Flow({
  step,
  points,
  money,
}: {
  step: Step
  points: FlowPoint[]
  money: (value: number) => string
}) {
  const t = useTranslations('TransactionCharts')
  const locale = useLocale()
  const name = usePointName(step)
  const compact = new Intl.NumberFormat(locale, {
    notation: 'compact',
    maximumFractionDigits: 1,
  })
  return (
    <figure className="min-w-0 space-y-3">
      <figcaption className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <span className="text-sm font-medium">{t(`flow_${step}`)}</span>
        <span className="flex gap-3 text-xs text-muted-foreground">
          {(['income', 'expense'] as const).map((series) => (
            <span key={series} className="flex items-center gap-1.5">
              <span
                aria-hidden
                className={cn('size-2.5 rounded-sm', SWATCH[series])}
              />
              {t(series)}
            </span>
          ))}
        </span>
      </figcaption>
      <ChartContainer
        config={{
          income: { label: t('income'), theme: COLORS.income },
          expense: { label: t('expense'), theme: COLORS.expense },
        }}
        className="aspect-auto h-52 w-full"
      >
        <BarChart
          data={points}
          margin={{ top: 8, right: 4, left: 0, bottom: 0 }}
          barGap={2}
          barCategoryGap="18%"
          accessibilityLayer
        >
          <CartesianGrid vertical={false} />
          <XAxis
            dataKey="from"
            tickFormatter={name.tick}
            tickLine={false}
            axisLine={false}
            minTickGap={20}
          />
          <YAxis
            width={44}
            tickFormatter={(value: number) => compact.format(value)}
            tickLine={false}
            axisLine={false}
            tickCount={4}
          />
          <ChartTooltip
            cursor={{ fill: 'currentColor', fillOpacity: 0.06 }}
            content={({ active, payload }) => {
              const point = payload?.[0]?.payload as FlowPoint | undefined
              if (!active || !point) return null
              return (
                <div className="space-y-1 rounded-lg border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-xl">
                  <p className="font-medium">{name.full(point)}</p>
                  {(['income', 'expense'] as const).map((series) => (
                    <p key={series} className="flex items-center gap-1.5">
                      <span
                        aria-hidden
                        className={cn('size-2.5 rounded-sm', SWATCH[series])}
                      />
                      <span className="text-muted-foreground">{t(series)}</span>
                      <span className="ml-auto pl-3 font-medium tabular-nums">
                        {money(point[series])}
                      </span>
                    </p>
                  ))}
                </div>
              )
            }}
          />
          {(['income', 'expense'] as const).map((series) => (
            <Bar
              key={series}
              dataKey={series}
              fill={`var(--color-${series})`}
              radius={[4, 4, 0, 0]}
              maxBarSize={24}
              isAnimationActive={false}
            />
          ))}
        </BarChart>
      </ChartContainer>
      <table className="sr-only">
        <caption>{t(`flow_${step}`)}</caption>
        <thead>
          <tr>
            <th scope="col">{t('period')}</th>
            <th scope="col">{t('income')}</th>
            <th scope="col">{t('expense')}</th>
          </tr>
        </thead>
        <tbody>
          {points
            .filter(({ income, expense }) => income || expense)
            .map((point) => (
              <tr key={point.from}>
                <th scope="row">{name.full(point)}</th>
                <td>{money(point.income)}</td>
                <td>{money(point.expense)}</td>
              </tr>
            ))}
        </tbody>
      </table>
    </figure>
  )
}

function Categories({
  spend,
  money,
}: {
  spend: ReturnType<typeof spendByCategory>
  money: (value: number) => string
}) {
  const t = useTranslations('TransactionCharts')
  const locale = useLocale()
  const categoryName = useCategoryName()
  const largest = Math.max(...spend.map(({ amount }) => amount), 0)
  return (
    <div className="min-w-0 space-y-3">
      <h3 className="text-sm font-medium">{t('byCategory')}</h3>
      {spend.length ? (
        <ol className="space-y-3">
          {spend.map(({ id, name, icon, amount, share }) => (
            <li key={id ?? 'rest'} className="space-y-1.5 text-sm">
              <div className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 truncate">
                  {id ? (
                    <>
                      <span aria-hidden>{icon}</span> {categoryName(name)}
                    </>
                  ) : (
                    t('others')
                  )}
                </span>
                <span className="shrink-0 tabular-nums">
                  {money(amount)}
                  <span className="ml-1.5 text-xs text-muted-foreground">
                    {(share / 100).toLocaleString(locale, {
                      style: 'percent',
                      maximumFractionDigits: share < 1 ? 1 : 0,
                    })}
                  </span>
                </span>
              </div>
              <div aria-hidden className="h-2 rounded-sm bg-muted">
                <div
                  className={cn('h-full rounded-sm', SWATCH.expense)}
                  style={{ width: `${Math.max(1, (amount / largest) * 100)}%` }}
                />
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-sm text-muted-foreground">{t('noExpenses')}</p>
      )}
    </div>
  )
}
