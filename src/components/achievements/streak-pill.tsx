'use client'

import { useTranslations } from 'next-intl'
import Link from 'next/link'

import { Flame } from './flame'
import { useAchievements } from './use-achievements'

/** Atalho do topo: a sequência de hoje, apagada enquanto falta registrar. */
export function StreakPill() {
  const t = useTranslations('Achievements')
  const { data } = useAchievements()
  const count = data?.streak.current ?? 0
  const label = data ? t('pill', { count }) : t('title')
  return (
    <Link
      href="/conquistas"
      aria-label={label}
      title={label}
      className="inline-flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-full px-2 text-sm font-bold tabular-nums transition-colors hover:bg-orange-500/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-500"
    >
      <Flame lit={data?.streak.recordedToday ?? false} className="h-6" />
      {data && count}
    </Link>
  )
}
