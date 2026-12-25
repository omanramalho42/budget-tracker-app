'use client'

import { useEffect, useRef, useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { toast } from 'sonner'

import { MarkCelebrated } from '@/app/(dashboard)/_actions/achievements'
import { Monny } from '@/components/monny'
import { useCall } from '@/components/monny-call/voice-call-provider'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog'
import type { AchievementsData } from '@/lib/achievements-data'
import { cn } from '@/lib/utils'

import styles from './achievements.module.css'
import { Embers } from './embers'
import { Flame } from './flame'
import { Medal } from './medal'
import { useAchievements, useAchievementsSync } from './use-achievements'
import { WeekStrip } from './week-strip'

// janelas e avisos em que a pessoa pode estar mexendo
const BUSY =
  '[role=dialog][data-state=open],[role=alertdialog][data-state=open],[data-sonner-toast]:not([data-removed=true])'
const button =
  'flex min-h-12 w-full items-center justify-center gap-2 rounded-full font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'
/** Medalhas mostradas de uma vez; as outras ficam na página. */
const SHOWN = 6

/**
 * Comemora a primeira transação do dia e as conquistas novas. Cada uma aparece
 * uma vez só, e nunca por cima de outra janela ou de uma chamada.
 */
export function Celebration() {
  const { data } = useAchievements()
  const { calling } = useCall()
  const [party, setParty] = useState<AchievementsData | null>(null)
  const [step, setStep] = useState<'streak' | 'achievements'>('streak')
  const shown = useRef(new Set<string>())
  useAchievementsSync()

  useEffect(() => {
    if (!data || calling || party) return
    // uma leitura feita antes da gravação ainda traz o que já apareceu
    const streak = data.celebrate.streak && !shown.current.has(data.today)
    const achievements = data.celebrate.achievements.filter(
      (key) => !shown.current.has(key),
    )
    if (!streak && !achievements.length) return
    const timer = setInterval(() => {
      // a comemoração já diz que a transação foi criada
      toast.dismiss('create-transaction')
      if (document.hidden || document.querySelector(BUSY)) return
      clearInterval(timer)
      if (streak) shown.current.add(data.today)
      for (const key of achievements) shown.current.add(key)
      setStep(streak ? 'streak' : 'achievements')
      setParty({ ...data, celebrate: { streak, achievements } })
      // se a gravação falhar, ela aparece de novo na próxima visita
      MarkCelebrated({
        day: streak ? data.today : null,
        keys: achievements,
      }).catch(() => {})
    }, 600)
    return () => clearInterval(timer)
  }, [data, calling, party])

  if (!party) return null
  const close = () => setParty(null)
  return (
    <Dialog open onOpenChange={close}>
      <DialogContent
        className={cn(
          'flex h-dvh max-w-none flex-col gap-0 overflow-hidden border-0 p-0 font-[family-name:var(--font-geist-sans)] text-white sm:h-[min(44rem,calc(100dvh-2rem))] sm:max-w-md sm:rounded-3xl [&>button:last-child]:right-3 [&>button:last-child]:top-3 [&>button:last-child]:grid [&>button:last-child]:size-11 [&>button:last-child]:place-items-center',
          step === 'streak' ? styles.burst : 'bg-[#1a0b47]',
        )}
      >
        {step === 'streak' ? (
          <StreakStep
            data={party}
            onContinue={() =>
              party.celebrate.achievements.length
                ? setStep('achievements')
                : close()
            }
          />
        ) : (
          <AchievementsStep data={party} onClose={close} />
        )}
      </DialogContent>
    </Dialog>
  )
}

function StreakStep({
  data,
  onContinue,
}: {
  data: AchievementsData
  onContinue: () => void
}) {
  const t = useTranslations('Achievements')
  const count = data.streak.current
  return (
    <>
      <Embers />
      <div className="relative flex min-h-0 flex-1 flex-col items-center justify-center text-center">
        <Flame className={cn('h-24', styles.flame)} />
        <DialogTitle className="mt-6">
          <span
            className={cn(
              'block text-[9rem] font-black leading-none tracking-tighter',
              styles.pop,
            )}
          >
            {count}
          </span>
          <span className="mt-2 block text-2xl font-semibold">
            {t('newStreak', { count })}
          </span>
        </DialogTitle>
        <DialogDescription className="mt-2 max-w-72 text-balance text-base text-white">
          {t('streakDone')}
        </DialogDescription>
      </div>
      <div className="relative space-y-3 p-4 sm:p-5">
        <div className="rounded-3xl bg-black/60 p-4 ring-1 ring-white/15">
          <WeekStrip data={data} />
        </div>
        <button
          type="button"
          onClick={onContinue}
          className={cn(button, 'bg-black ring-1 ring-white/60')}
        >
          {t('continue')}
          <ChevronRight aria-hidden className="size-4" />
        </button>
      </div>
    </>
  )
}

function AchievementsStep({
  data,
  onClose,
}: {
  data: AchievementsData
  onClose: () => void
}) {
  const t = useTranslations('Achievements')
  const fresh = data.achievements.filter(({ key }) =>
    data.celebrate.achievements.includes(key),
  )
  const single = fresh.length === 1
  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col items-center overflow-y-auto px-5 pt-8 text-center">
        <Monny mood="ready" className="my-auto w-40 shrink-0 sm:w-48" />
        <DialogTitle className="mt-4 text-3xl font-black">
          {t('newAchievement', { count: fresh.length })}
        </DialogTitle>
        <DialogDescription className="mt-1 text-base text-violet-100">
          {t('newAchievementText')}
        </DialogDescription>
        <ul
          className={cn(
            'mb-auto mt-6 grid w-full gap-x-3 gap-y-5',
            single ? 'grid-cols-1' : 'grid-cols-3',
          )}
        >
          {/* as mais difíceis de cada grupo vêm por último na lista */}
          {fresh
            .slice()
            .reverse()
            .slice(0, SHOWN)
            .map(({ key, group, target }) => (
              <li key={key} className="flex flex-col items-center gap-2">
                <Medal
                  group={group}
                  className={cn(single ? 'size-28' : 'size-16', styles.pop)}
                />
                <span
                  className={cn(
                    'font-bold leading-tight',
                    single ? 'text-xl' : 'text-sm',
                  )}
                >
                  {t(key)}
                </span>
                {single && (
                  <span className="text-violet-100">
                    {t(`how_${group}`, { target })}
                  </span>
                )}
              </li>
            ))}
        </ul>
      </div>
      <div className="grid gap-2 p-4 sm:p-5">
        <Link
          href="/conquistas"
          onClick={onClose}
          className={cn(button, 'bg-white text-[#1a0b47]')}
        >
          {t('seeAll')}
        </Link>
        <button type="button" onClick={onClose} className={button}>
          {t('continue')}
        </button>
      </div>
    </>
  )
}
