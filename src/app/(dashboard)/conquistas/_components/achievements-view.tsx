'use client'

import { useEffect, useState } from 'react'
import { CalendarCheck, Flame, Receipt, Trophy } from 'lucide-react'
import { useTranslations } from 'next-intl'

import {
  useAchievements,
  useDayFormat,
} from '@/components/achievements/use-achievements'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import type { AchievementsData } from '@/lib/achievements-data'

import { AchievementList } from './achievement-list'
import { DayCalendar } from './day-calendar'
import { LoadFailed } from './load-failed'
import { Rhythm } from './rhythm'
import { StreakHero } from './streak-hero'

export function AchievementsView() {
  const { data, isError, refetch } = useAchievements()
  // a chama do topo pode carregar os dados antes de esta parte da página, e o
  // primeiro desenho precisa ser igual ao do servidor
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  if (mounted && !data && isError)
    return <LoadFailed onRetry={() => refetch()} />
  if (!mounted || !data)
    return (
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-[30rem] rounded-3xl" />
        <Skeleton className="h-[30rem] rounded-3xl" />
      </div>
    )
  return (
    <>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="space-y-6">
          <StreakHero data={data} />
          <Numbers data={data} />
        </div>
        <div className="space-y-6">
          <DayCalendar today={data.today} days={data.days} />
          <Rhythm today={data.today} days={data.days} />
        </div>
      </div>
      <AchievementList achievements={data.achievements} />
    </>
  )
}

function Numbers({ data }: { data: AchievementsData }) {
  const t = useTranslations('Achievements')
  const format = useDayFormat()
  const { streak, days, access, achievements } = data
  const unlocked = achievements.filter((item) => item.unlocked).length
  const total = achievements.length
  const percent = Math.round((unlocked / total) * 100)
  const cards = [
    {
      icon: Flame,
      name: t('best'),
      value: streak.best,
      hint: t('currentStreak', { count: streak.current }),
    },
    {
      icon: Receipt,
      name: t('recordedDays'),
      value: days.length,
      hint:
        days.length > 0 &&
        t('since', { date: format(days[0].day, { dateStyle: 'medium' }) }),
    },
    {
      icon: CalendarCheck,
      name: t('accessDays'),
      value: access,
      hint: t('accessHint'),
    },
    {
      icon: Trophy,
      name: t('unlockedCount'),
      value: `${percent}%`,
      hint: (
        <>
          <Progress
            aria-hidden
            value={percent}
            className="mb-2 h-2"
            indicator="bg-orange-500"
          />
          {t('unlockedOf', { count: unlocked, total })}
        </>
      ),
    },
  ]
  return (
    <dl className="grid grid-cols-2 gap-3">
      {cards.map(({ icon: Icon, name, value, hint }) => (
        <div
          key={name}
          className="flex min-h-40 flex-col rounded-3xl border bg-card p-4 sm:p-5"
        >
          <dt className="flex items-start gap-2 text-sm font-medium">
            <Icon aria-hidden className="mt-0.5 size-4 shrink-0" />
            {name}
          </dt>
          <dd className="flex flex-1 flex-col">
            <span className="my-auto py-2 font-[family-name:var(--font-geist-sans)] text-4xl font-extrabold text-orange-700 dark:text-orange-400">
              {value}
            </span>
            <span className="text-sm text-muted-foreground">{hint}</span>
          </dd>
        </div>
      ))}
    </dl>
  )
}
