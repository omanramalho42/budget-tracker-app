'use client'

import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { useDayFormat } from '@/components/achievements/use-achievements'
import { Button } from '@/components/ui/button'
import { shiftDay, weekday } from '@/lib/achievements'
import type { AchievementsData } from '@/lib/achievements-data'
import { cn } from '@/lib/utils'

const WEEKS = 20

const shade = (count: number) =>
  count >= 6
    ? 'bg-orange-600 dark:bg-orange-500'
    : count >= 3
      ? 'bg-orange-500/70'
      : count
        ? 'bg-orange-500/40'
        : 'bg-muted'

/** Vinte semanas de uma vez: uma coluna por semana, de segunda a domingo. */
export function Rhythm({
  today,
  days,
}: Pick<AchievementsData, 'today' | 'days'>) {
  const t = useTranslations('Achievements')
  const format = useDayFormat()
  const [page, setPage] = useState(0)
  const counts = new Map(days.map(({ day, count }) => [day, count]))
  const thisMonday = shiftDay(today, -weekday(today))
  const start = shiftDay(thisMonday, -7 * (WEEKS * (page + 1) - 1))
  const all = Array.from({ length: WEEKS * 7 }, (_, index) =>
    shiftDay(start, index),
  )
  const last = all[all.length - 1]
  const end = last < today ? last : today
  const from = format(start, { dateStyle: 'medium' })
  const to = format(end, { dateStyle: 'medium' })

  return (
    <section className="rounded-3xl border bg-card p-4 sm:p-5">
      <h2 className="text-lg font-bold">{t('rhythm')}</h2>
      <p className="text-sm text-muted-foreground">{t('rhythmText')}</p>
      <div className="mt-4 flex gap-2">
        <div
          aria-hidden
          className="grid grid-rows-7 gap-[3px] text-xs text-muted-foreground sm:gap-1"
        >
          {all.slice(0, 7).map((day) => (
            <span key={day} className="flex w-4 items-center leading-none">
              {format(day, { weekday: 'narrow' })}
            </span>
          ))}
        </div>
        <div
          role="img"
          aria-label={t('rhythmPicture', {
            from,
            to,
            count: all.filter((day) => counts.has(day)).length,
          })}
          className="grid flex-1 grid-flow-col grid-rows-7 gap-[3px] sm:gap-1"
          style={{ gridTemplateColumns: `repeat(${WEEKS}, minmax(0, 1fr))` }}
        >
          {all.map((day) => (
            <span
              key={day}
              className={cn(
                'aspect-square rounded-[3px] sm:rounded-md',
                day <= today && shade(counts.get(day) ?? 0),
              )}
            />
          ))}
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between gap-2">
        <Button
          variant="secondary"
          size="icon"
          className="size-11 rounded-full"
          aria-label={t('earlier')}
          disabled={!days.length || days[0].day >= start}
          onClick={() => setPage(page + 1)}
        >
          <ChevronLeft aria-hidden className="size-5" />
        </Button>
        <p className="text-center text-sm">
          {from} – {to}
        </p>
        <Button
          variant="secondary"
          size="icon"
          className="size-11 rounded-full"
          aria-label={t('later')}
          disabled={!page}
          onClick={() => setPage(page - 1)}
        >
          <ChevronRight aria-hidden className="size-5" />
        </Button>
      </div>
    </section>
  )
}
