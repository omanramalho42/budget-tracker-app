'use client'

import { Check } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { shiftDay, weekday, type Day } from '@/lib/achievements'
import type { AchievementsData } from '@/lib/achievements-data'
import { cn } from '@/lib/utils'

import { useDayFormat } from './use-achievements'

/** De segunda a domingo, com os dias em que houve transação criada. */
export function WeekStrip({
  data: { today, days },
}: {
  data: Pick<AchievementsData, 'today' | 'days'>
}) {
  const t = useTranslations('Achievements')
  const format = useDayFormat()
  const recorded = new Set(days.map(({ day }) => day))
  const monday = shiftDay(today, -weekday(today))
  const week = Array.from({ length: 7 }, (_, index) => shiftDay(monday, index))
  const on = (day: Day) => recorded.has(day)
  return (
    <ol aria-label={t('week')} className="grid grid-cols-7 text-center text-sm">
      {week.map((day, index) => {
        const done = on(day)
        const date = format(day, { day: 'numeric', month: 'long' })
        return (
          <li key={day}>
            <span aria-hidden className="mb-2 block text-white/80">
              {format(day, { weekday: 'narrow' })}
            </span>
            <span className="sr-only">
              {day <= today && t(done ? 'dayDone' : 'dayMissed', { date })}
            </span>
            {/* a faixa une os dias seguidos */}
            <span
              aria-hidden
              className={cn(
                'flex h-9 items-center justify-center',
                done && 'bg-red-600/30',
                done && (!index || !on(week[index - 1])) && 'rounded-l-full',
                done &&
                  (index === 6 || !on(week[index + 1])) &&
                  'rounded-r-full',
              )}
            >
              <span
                className={cn(
                  'grid size-9 place-items-center rounded-full tabular-nums',
                  day === today &&
                    (done
                      ? 'bg-gradient-to-b from-[#ff7a2e] to-[#f5301f]'
                      : 'ring-2 ring-inset ring-[#ff7a2e]'),
                  !done && day > today && 'text-white/60',
                )}
              >
                {done ? <Check className="size-4" /> : Number(day.slice(8))}
              </span>
            </span>
          </li>
        )
      })}
    </ol>
  )
}
