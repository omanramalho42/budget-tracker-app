'use client'

import { useEffect, useRef, useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { toast } from 'sonner'

import { MarkCelebrated } from '@/app/(dashboard)/_actions/achievements'
import { useCall } from '@/components/monny-call/voice-call-provider'
import { useTrail } from '@/components/trail/use-trail'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog'
import type { AchievementsData } from '@/lib/achievements-data'
import { monnyArt } from '@/lib/monny-art'
import { isTrailStep } from '@/lib/trail'
import { cn } from '@/lib/utils'

import styles from './achievements.module.css'
import { Embers } from './embers'
import { FireMonny, partyArt } from './fire-monny'
import { Medal } from './medal'
import { useAchievements, useAchievementsSync } from './use-achievements'
import { WeekStrip } from './week-strip'

// janelas, avisos e o guia da página, em que a pessoa pode estar mexendo
const BUSY =
  '[role=dialog][data-state=open],[role=alertdialog][data-state=open],[data-sonner-toast]:not([data-removed=true]),[class*=react-joyride__]'
const button =
  'flex min-h-12 w-full items-center justify-center gap-2 rounded-full font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'
/** Medalhas mostradas de uma vez; as outras ficam na página. */
const SHOWN = 6
// posição (%), cor e atraso (s)
const CONFETTI = Array.from({ length: 28 }, (_, index) => ({
  left: (index * 37) % 100,
  background: ['#fbbf24', '#f472b6', '#38bdf8', '#34d399', '#a78bfa'][
    index % 5
  ],
  animationDelay: `${0.5 + ((index * 13) % 28) / 14}s`,
}))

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
          'dialog-fit-full flex h-dvh max-w-none flex-col gap-0 overflow-hidden border-0 p-0 font-[family-name:var(--font-geist-sans)] text-white sm:h-[min(44rem,calc(100dvh-2rem))] sm:max-w-md sm:rounded-3xl [&>button:last-child]:right-3 [&>button:last-child]:top-3 [&>button:last-child]:grid [&>button:last-child]:size-11 [&>button:last-child]:place-items-center',
          step === 'streak' ? styles.burst : styles.trophyRoom,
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
        <div className="relative h-[min(20rem,42dvh)] w-full max-w-sm">
          <span aria-hidden className={styles.rays} />
          <span aria-hidden className={cn('absolute inset-0', styles.flash)} />
          <FireMonny
            src={partyArt(count - 1)}
            className={cn('absolute inset-0 size-full', styles.before)}
          />
          <span className={cn('absolute inset-0', styles.after)}>
            <FireMonny
              src={partyArt(count)}
              className={cn('size-full', styles.float)}
            />
          </span>
        </div>
        <DialogTitle className="relative">
          <span className="grid text-[7.5rem] font-black leading-none tracking-tighter">
            <span
              aria-hidden
              className={cn('col-start-1 row-start-1', styles.oldDay)}
            >
              {count - 1}
            </span>
            <span className={cn('col-start-1 row-start-1', styles.newDay)}>
              {count}
            </span>
          </span>
          <span className="mt-1 block text-2xl font-semibold">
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
  // leva ao próximo passo enquanto houver um que o plano da pessoa inclui
  const { trail } = useTrail()
  const next = !!trail?.current && fresh.some(({ key }) => isTrailStep(key))
  return (
    <>
      <span aria-hidden className="pointer-events-none absolute inset-0">
        {CONFETTI.map(({ left, ...look }) => (
          <i
            key={left}
            className={styles.confetti}
            style={{ left: `${left}%`, ...look }}
          />
        ))}
      </span>
      <div className="relative flex min-h-0 flex-1 flex-col items-center overflow-y-auto overflow-x-hidden px-4 pt-6 text-center">
        <div
          className={cn(
            'relative mt-auto aspect-[950/910] shrink-0',
            single ? 'w-[min(24rem,100%,52dvh)]' : 'w-[min(18rem,100%,38dvh)]',
          )}
        >
          <span aria-hidden className={styles.rays} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={monnyArt().trophy}
            alt=""
            className={cn('relative size-full', styles.leap)}
          />
          {/* a placa leva o nome da conquista, no idioma da pessoa */}
          <div
            className={cn(
              'absolute left-[26%] top-[62.5%] flex h-[25.5%] w-[71%] items-center gap-[3%] overflow-hidden rounded-2xl border-2 border-amber-300 bg-gradient-to-r from-[#20385f] to-[#1f6f86] px-[4%] text-left shadow-[0_0_24px_#fbbf2488]',
              styles.plaque,
              styles.shine,
            )}
          >
            <Medal
              group={fresh[fresh.length - 1].group}
              className="h-[82%] shrink-0"
            />
            <span
              className={cn(
                'text-balance font-extrabold leading-tight text-amber-100',
                single ? 'text-lg sm:text-xl' : 'text-sm',
              )}
            >
              {single
                ? t(fresh[0].key)
                : t('newAchievements', { count: fresh.length })}
            </span>
          </div>
        </div>
        <DialogTitle className="mt-3 text-3xl font-black">
          {t('unlockedNow')}
        </DialogTitle>
        <DialogDescription className="mb-auto mt-1 text-balance text-base text-violet-100">
          {single
            ? t(`how_${fresh[0].group}`, { target: fresh[0].target })
            : t('newAchievementText')}
        </DialogDescription>
        {!single && (
          <ul className="mb-auto mt-5 grid w-full grid-cols-3 gap-x-3 gap-y-4">
            {/* as mais difíceis de cada grupo vêm por último na lista */}
            {fresh
              .slice()
              .reverse()
              .slice(0, SHOWN)
              .map(({ key, group }, index) => (
                <li
                  key={key}
                  className={cn(
                    'flex flex-col items-center gap-1.5',
                    styles.pop,
                  )}
                  style={{ animationDelay: `${1 + index * 0.12}s` }}
                >
                  <Medal group={group} className="size-14" />
                  <span className="text-sm font-bold leading-tight">
                    {t(key)}
                  </span>
                </li>
              ))}
          </ul>
        )}
      </div>
      <div className="relative grid gap-2 p-4 sm:p-5">
        <Link
          href={next ? '/primeiros-passos' : '/conquistas'}
          onClick={onClose}
          className={cn(button, 'bg-white text-[#1a0b47]')}
        >
          {t(next ? 'nextStep' : 'seeAll')}
        </Link>
        <button type="button" onClick={onClose} className={button}>
          {t('continue')}
        </button>
      </div>
    </>
  )
}
