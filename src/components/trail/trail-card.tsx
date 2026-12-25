'use client'

import { useEffect, useState } from 'react'
import { ChevronRight, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import Link from 'next/link'

import { Medal } from '@/components/achievements/medal'
import { Progress } from '@/components/ui/progress'
import { groupOf } from '@/lib/trail'

import { useTrail, useTrailChoice } from './use-trail'

/** No painel: o próximo passo, até a trilha acabar ou a pessoa esconder. */
export function TrailCard() {
  const t = useTranslations('Trail')
  const tAchievements = useTranslations('Achievements')
  const { trail, choices } = useTrail()
  const { mutate, isError, variables } = useTrailChoice()
  // os dados podem já estar prontos aqui, e o primeiro desenho é o do servidor
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  if (!mounted || !trail?.current || choices?.hidden) return null
  // some no toque e só volta se não der para salvar
  if (variables === 'hidden' && !isError) return null
  const group = groupOf(trail.current)
  const { done, total } = trail
  return (
    <section className="relative rounded-3xl border border-violet-500/40 bg-gradient-to-r from-violet-500/15 to-fuchsia-500/10 transition-colors hover:border-violet-500">
      <Link
        href="/primeiros-passos"
        className="flex items-center gap-4 rounded-3xl p-4 pr-14 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-500 sm:gap-5 sm:p-5 sm:pr-16"
      >
        <Medal group={group} className="size-16 sm:size-20" />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-violet-700 dark:text-violet-300">
            {t('title')} ·{' '}
            {tAchievements('unlockedOf', { count: done, total })}
          </span>
          <b className="block text-balance text-lg leading-snug">{t(group)}</b>
          <Progress
            aria-hidden
            value={(done / total) * 100}
            className="mt-2 h-2 max-w-md bg-violet-500/20"
            indicator="bg-violet-500"
          />
          <span className="mt-2 inline-flex items-center gap-1 text-sm font-semibold">
            {t('open')}
            <ChevronRight aria-hidden className="size-4" />
          </span>
        </span>
      </Link>
      <button
        type="button"
        aria-label={t('hide')}
        title={t('hide')}
        onClick={() => mutate('hidden')}
        className="absolute right-2 top-2 grid size-11 place-items-center rounded-full text-muted-foreground hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-500"
      >
        <X aria-hidden className="size-4" />
      </button>
    </section>
  )
}
