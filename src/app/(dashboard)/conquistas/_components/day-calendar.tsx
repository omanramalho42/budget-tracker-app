'use client'

import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import { Flame } from '@/components/achievements/flame'
import {
  achievementsKey,
  fetchJson,
  useDayFormat,
} from '@/components/achievements/use-achievements'
import { Button } from '@/components/ui/button'
import { useCategoryName } from '@/hooks/use-category-name'
import { useMoney } from '@/hooks/use-money'
import { fromDay, shiftDay, weekday, type Day } from '@/lib/achievements'
import type { AchievementsData, MonthTransaction } from '@/lib/achievements-data'
import { cn } from '@/lib/utils'

import { LoadFailed } from './load-failed'
import { MoneyMonny } from './money-monny'

function shiftMonth(month: string, amount: number) {
  const date = fromDay(`${month}-01`)
  date.setUTCMonth(date.getUTCMonth() + amount)
  return date.toISOString().slice(0, 7)
}

function totals(rows: MonthTransaction[]) {
  const sum = (type: string) =>
    rows.reduce((all, row) => (row.type === type ? all + row.amount : all), 0)
  return { income: sum('income'), expense: sum('expanse') }
}

/** O mês em calendário. Tocar em um dia mostra o resumo das transações dele. */
export function DayCalendar({
  today,
  days,
}: Pick<AchievementsData, 'today' | 'days'>) {
  const t = useTranslations('Achievements')
  const format = useDayFormat()
  const [selected, setSelected] = useState<Day>(today)
  const month = selected.slice(0, 7)
  const { data, isError, refetch } = useQuery({
    queryKey: [...achievementsKey, 'days', month],
    queryFn: () =>
      fetchJson<MonthTransaction[]>(`/api/achievements/days?month=${month}`),
  })

  const byDay = new Map<Day, MonthTransaction[]>()
  for (const row of data ?? [])
    byDay.set(row.day, [...(byDay.get(row.day) ?? []), row])
  const recorded = new Set(days.map(({ day }) => day))
  const first = `${month}-01`
  const length = Number(shiftDay(`${shiftMonth(month, 1)}-01`, -1).slice(8))
  const cells = Array.from({ length }, (_, index) => shiftDay(first, index))
  const monday = shiftDay(first, -weekday(first))
  // ao trocar de mês, abre hoje ou o dia 1
  const go = (amount: number) => {
    const next = shiftMonth(month, amount)
    setSelected(today.startsWith(next) ? today : `${next}-01`)
  }

  return (
    <section className="rounded-3xl border bg-card p-4 sm:p-5">
      <h2 data-tour="achievements-calendar" className="text-lg font-bold">
        {t('calendar')}
      </h2>
      <div className="mt-3 flex items-center gap-2">
        <p aria-live="polite" className="flex-1 font-semibold first-letter:uppercase">
          {format(first, { month: 'long', year: 'numeric' })}
        </p>
        <Button
          variant="secondary"
          size="icon"
          className="size-11 rounded-full"
          aria-label={t('previousMonth')}
          onClick={() => go(-1)}
        >
          <ChevronLeft aria-hidden className="size-5" />
        </Button>
        <Button
          variant="secondary"
          size="icon"
          className="size-11 rounded-full"
          aria-label={t('nextMonth')}
          onClick={() => go(1)}
        >
          <ChevronRight aria-hidden className="size-5" />
        </Button>
      </div>

      <div className="mt-3 min-h-44">
        {data && (
          <>
            <MoneyMonny {...totals(data)} />
            {data.length > 0 && (
              <>
                <h3 className="sr-only">{t('monthSummary')}</h3>
                <Totals {...totals(data)} />
              </>
            )}
          </>
        )}
      </div>

      <div
        aria-hidden
        className="mt-4 grid grid-cols-7 gap-1 pb-1 text-center text-xs font-medium text-muted-foreground"
      >
        {Array.from({ length: 7 }, (_, index) => (
          <span key={index}>
            {format(shiftDay(monday, index), { weekday: 'short' })}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map((day, index) => {
          const rows = byDay.get(day) ?? []
          const { income, expense } = totals(rows)
          const lit = recorded.has(day)
          const label = t('dayLabel', {
            date: format(day, { dateStyle: 'full' }),
            count: rows.length,
          })
          return (
            <button
              key={day}
              type="button"
              aria-pressed={day === selected}
              aria-current={day === today ? 'date' : undefined}
              aria-label={lit ? `${label}. ${t('calendarLegend')}` : label}
              onClick={() => setSelected(day)}
              style={index ? undefined : { gridColumnStart: weekday(day) + 1 }}
              className={cn(
                'relative flex h-14 flex-col items-center justify-center gap-1 rounded-xl text-sm tabular-nums transition-colors hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-500',
                lit && 'bg-orange-500/15 font-bold hover:bg-orange-500/25',
                day > today && 'text-muted-foreground',
                day === today && 'ring-1 ring-inset ring-orange-500',
                day === selected &&
                  'bg-foreground text-background hover:bg-foreground',
              )}
            >
              {lit && (
                <Flame className="absolute -top-1 right-0 h-5 sm:right-1" />
              )}
              {Number(day.slice(8))}
              <span className="flex h-1.5 gap-1">
                {income > 0 && (
                  <i className="size-1.5 rounded-full bg-emerald-500" />
                )}
                {expense > 0 && (
                  <i className="size-1.5 rounded-full bg-rose-500" />
                )}
              </span>
            </button>
          )
        })}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <li className="flex items-center gap-1.5">
          <Flame className="h-4" />
          {t('calendarLegend')}
        </li>
        <li className="flex items-center gap-1.5">
          <i className="size-2 rounded-full bg-emerald-500" />
          {t('income')}
        </li>
        <li className="flex items-center gap-1.5">
          <i className="size-2 rounded-full bg-rose-500" />
          {t('expense')}
        </li>
      </ul>

      <div className="mt-4 border-t pt-4">
        {isError && !data ? (
          <LoadFailed onRetry={() => refetch()} />
        ) : (
          data && <DaySummary day={selected} rows={byDay.get(selected) ?? []} />
        )}
      </div>
    </section>
  )
}

function Totals({ income, expense }: { income: number; expense: number }) {
  const t = useTranslations('Achievements')
  const money = useMoney()
  return (
    <dl className="mt-3 grid grid-cols-3 gap-2 tabular-nums">
      {(
        [
          ['income', income, 'text-emerald-700 dark:text-emerald-400'],
          ['expense', expense, 'text-rose-700 dark:text-rose-400'],
          ['balance', income - expense, ''],
        ] as const
      ).map(([name, value, color]) => (
        <div key={name} className="min-w-0">
          <dt className="text-sm text-muted-foreground">{t(name)}</dt>
          <dd
            className={cn(
              'break-words text-sm font-bold min-[400px]:text-base sm:text-lg',
              color,
            )}
          >
            {money.format(value)}
          </dd>
        </div>
      ))}
    </dl>
  )
}

function DaySummary({ day, rows }: { day: Day; rows: MonthTransaction[] }) {
  const t = useTranslations('Achievements')
  const format = useDayFormat()
  const money = useMoney()
  const categoryName = useCategoryName()
  const { income, expense } = totals(rows)
  return (
    <div aria-live="polite">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h3 className="font-bold first-letter:uppercase">
          {format(day, { weekday: 'long', day: 'numeric', month: 'long' })}
        </h3>
        {rows.length > 0 && (
          <p className="text-sm text-muted-foreground">
            {t('dayCount', { count: rows.length })}
          </p>
        )}
      </div>
      {!rows.length ? (
        <p className="mt-1 text-muted-foreground">{t('dayEmpty')}</p>
      ) : (
        <>
          <Totals income={income} expense={expense} />
          <ul className="mt-3 max-h-72 divide-y overflow-y-auto">
            {rows.map((row) => (
              <li key={row.id} className="flex items-center gap-3 py-2.5">
                <span aria-hidden className="text-xl">
                  {row.categoryIcon}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">
                    {row.description || categoryName(row.category)}
                  </span>
                  {row.description && (
                    <span className="block truncate text-sm text-muted-foreground">
                      {categoryName(row.category)}
                    </span>
                  )}
                </span>
                <span
                  className={cn(
                    'shrink-0 font-semibold tabular-nums',
                    row.type === 'income'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-rose-700 dark:text-rose-400',
                  )}
                >
                  {row.type === 'income' ? '+' : '−'}
                  {money.format(row.amount)}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
