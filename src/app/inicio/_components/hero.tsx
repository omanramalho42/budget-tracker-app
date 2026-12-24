'use client'

import { useRef } from 'react'
import Link from 'next/link'
import {
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from 'framer-motion'
import { useTranslations } from 'next-intl'

import { trialCredits, trialDays } from '@/lib/plan-catalog'

import { HeroArt } from './hero-art'

export function Hero({ body, signedIn }: { body: string; signedIn: boolean }) {
  const t = useTranslations('Landing')
  const section = useRef<HTMLElement>(null)
  const reduced = useReducedMotion()
  const { scrollYProgress } = useScroll({
    target: section,
    offset: ['start start', 'end start'],
  })
  const textY = useTransform(scrollYProgress, (at) => (reduced ? 0 : at * 140))
  const artY = useTransform(scrollYProgress, (at) => (reduced ? 0 : at * -50))
  const starsY = useTransform(scrollYProgress, (at) => (reduced ? 0 : at * 260))

  return (
    <section
      ref={section}
      className="relative isolate overflow-hidden bg-[#1a0b47] pb-20 pt-24 lg:pb-28 lg:pt-28"
    >
      <motion.div
        aria-hidden
        style={{ y: starsY }}
        className="absolute inset-0 -z-10 bg-[radial-gradient(circle,#c9b6ff_1.2px,transparent_1.6px),radial-gradient(circle,#ffb869_1px,transparent_1.4px)] opacity-40 [background-position:0_0,70px_110px] [background-size:170px_190px,230px_210px]"
      />
      <div className="mx-auto grid max-w-7xl items-center gap-6 px-5 sm:px-8 lg:grid-cols-[1.05fr_1fr] lg:gap-10">
        <motion.div style={{ y: textY }} className="min-w-0">
          <h1 className="text-balance text-[2.75rem] font-black leading-[1.02] tracking-tight sm:text-6xl xl:text-7xl">
            {t('heroTitle')}
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-violet-100/85 sm:text-xl">
            {t('heroText')}
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link
              href={signedIn ? '/' : '/sign-up'}
              className="inline-flex min-h-14 items-center justify-center rounded-2xl bg-[#ff8a2b] px-7 text-lg font-bold text-[#1a0b47] transition-transform hover:scale-[1.03] focus-visible:outline focus-visible:outline-4 focus-visible:outline-white active:scale-[.98]"
            >
              {t(signedIn ? 'openApp' : 'start')}
            </Link>
            <a
              href="#precos"
              className="inline-flex min-h-14 items-center justify-center rounded-2xl border-2 border-violet-300/40 px-7 text-lg font-bold transition-colors hover:bg-white/10 focus-visible:outline focus-visible:outline-4 focus-visible:outline-white"
            >
              {t('seePrices')}
            </a>
          </div>
          <p className="mt-4 text-sm text-violet-200/80">
            {t('trialLine', { days: trialDays, credits: trialCredits })}
          </p>
        </motion.div>
        <motion.div
          style={{ y: artY }}
          className="mx-auto w-full min-w-0 max-w-[25rem] sm:max-w-[32rem] lg:max-w-none"
        >
          <HeroArt body={body} progress={scrollYProgress} />
        </motion.div>
      </div>
    </section>
  )
}
