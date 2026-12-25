'use client'

import { useTranslations } from 'next-intl'
import Link from 'next/link'

import { Medal } from '@/components/achievements/medal'
import { useDayFormat } from '@/components/achievements/use-achievements'
import { Progress } from '@/components/ui/progress'
import type { AchievementGroup } from '@/lib/achievements'
import type { AchievementsData } from '@/lib/achievements-data'

type Item = AchievementsData['achievements'][number]

/** Onde cada conquista é feita no app. */
const PLACES: Record<AchievementGroup, string> = {
  streak: '/',
  records: '/',
  access: '/',
  categories: '/manage',
  deposits: '/cofrinho',
  goals: '/cofrinho',
  blue: '/',
  cap: '/assistente',
  invoices: '/',
}

export function AchievementList({ achievements }: { achievements: Item[] }) {
  const t = useTranslations('Achievements')
  const near = achievements
    .filter(({ unlocked }) => !unlocked)
    .sort((a, b) => b.value / b.target - a.value / a.target)
    .slice(0, 3)
  return (
    <>
      {near.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-bold">{t('nextUp')}</h2>
          <ul className="grid gap-3 md:grid-cols-3">
            {near.map((item) => (
              <li key={item.key}>
                <Link
                  href={PLACES[item.group]}
                  className="flex h-full items-center gap-4 rounded-3xl border bg-card p-4 transition-colors hover:border-orange-500/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-500"
                >
                  <Medal group={item.group} className="size-16" />
                  <Details item={item} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section>
        <h2 data-tour="achievements-list" className="mb-3 text-lg font-bold">
          {t('all')}
        </h2>
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          {achievements.map((item) => (
            <li
              key={item.key}
              className="flex flex-col items-center gap-3 rounded-3xl border bg-card p-4 text-center"
            >
              <Medal
                group={item.group}
                locked={!item.unlocked}
                className="size-20"
              />
              <Details item={item} />
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}

function Details({ item }: { item: Item }) {
  const t = useTranslations('Achievements')
  const format = useDayFormat()
  const { key, group, target, value, unlocked, unlockedAt } = item
  return (
    <div className="flex w-full min-w-0 flex-1 flex-col">
      <p className="font-bold leading-tight">{t(key)}</p>
      <p className="mt-1 text-sm text-muted-foreground">
        {t(`how_${group}`, { target })}
      </p>
      {unlocked ? (
        <p className="mt-auto pt-2 text-sm font-medium text-emerald-700 dark:text-emerald-400">
          {unlockedAt
            ? t('unlockedOn', {
                date: format(unlockedAt, { dateStyle: 'short' }),
              })
            : t('unlocked')}
        </p>
      ) : (
        target > 1 && (
          <div className="mt-auto pt-3 text-sm tabular-nums">
            <Progress
              aria-hidden
              value={(value / target) * 100}
              className="mb-1 h-1.5"
              indicator="bg-orange-500"
            />
            {t('unlockedOf', { count: value, total: target })}
          </div>
        )
      )}
    </div>
  )
}
