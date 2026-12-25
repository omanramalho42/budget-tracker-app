'use client'

import { useTranslations } from 'next-intl'

import styles from '@/components/achievements/achievements.module.css'
import { Embers } from '@/components/achievements/embers'
import { fireArt, FireMonny } from '@/components/achievements/fire-monny'
import { WeekStrip } from '@/components/achievements/week-strip'
import { Button } from '@/components/ui/button'
import { FIRE_LEVELS, fireLevel } from '@/lib/achievements'
import type { AchievementsData } from '@/lib/achievements-data'
import { cn } from '@/lib/utils'

import CreateTransactionDialog from '../../_components/create-transaction-dialog'

export function StreakHero({ data }: { data: AchievementsData }) {
  const t = useTranslations('Achievements')
  const { current, recordedToday } = data.streak
  const next = data.achievements.find(
    ({ group, unlocked }) => group === 'streak' && !unlocked,
  )
  return (
    <section className="relative overflow-hidden rounded-3xl bg-[#0b0504] bg-[radial-gradient(ellipse_70%_45%_at_50%_30%,#6b1409,transparent)] p-5 text-white">
      <Embers />
      <div className="relative">
        <div className="flex flex-col items-center pb-6 text-center">
          <FireMonny
            src={fireArt(current)}
            className={cn('h-60', styles.float)}
          />
          <p className="mt-2 rounded-full bg-white/10 px-3 py-1 text-sm font-semibold">
            {t('fireLevel', { level: fireLevel(current), total: FIRE_LEVELS })}
          </p>
          <h2 className="mt-3 font-[family-name:var(--font-geist-sans)] text-[#ff7038]">
            <span className="block text-8xl font-black leading-none tracking-tighter">
              {current}
            </span>
            <span className="mt-1 block text-2xl font-bold">
              {t('streakUnit', { count: current })}
            </span>
          </h2>
        </div>
        <div
          data-tour="achievements-streak"
          className="rounded-3xl bg-white/[0.07] p-4 ring-1 ring-white/10"
        >
          <WeekStrip data={data} />
          <p className="mt-4 border-t border-white/15 pt-4">
            {t(
              recordedToday
                ? 'streakDone'
                : current
                  ? 'streakPending'
                  : 'streakEmpty',
            )}
          </p>
          {next && (
            <p className="mt-1 text-sm text-white/75">
              {t('nextStreak', {
                count: next.target - current,
                name: t(next.key),
              })}
            </p>
          )}
          {!recordedToday && (
            <div className="mt-4 grid gap-2 min-[400px]:grid-cols-2">
              <CreateTransactionDialog
                type="expanse"
                trigger={
                  <Button className="h-11 rounded-full bg-white font-bold text-black hover:bg-white/90">
                    {t('addExpense')}
                  </Button>
                }
              />
              <CreateTransactionDialog
                type="income"
                trigger={
                  <Button className="h-11 rounded-full bg-white/15 font-bold text-white hover:bg-white/25">
                    {t('addIncome')}
                  </Button>
                }
              />
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
