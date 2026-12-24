'use client'

import { useRef } from 'react'
import {
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
  type MotionValue,
} from 'framer-motion'
import { useLocale, useTranslations } from 'next-intl'

const PRICES = [28.9, 32.4, 21.9, 6.8, 2.99]
const TOTAL = PRICES.reduce((sum, price) => sum + price, 0)
const ITEMS = ['rice', 'milk', 'coffee', 'bananas', 'soap'] as const

/** Um campo do lançamento, preenchido quando a leitura passa por ele. */
function Field({
  label,
  value,
  at,
  progress,
}: {
  label: string
  value: string
  at: number
  progress: MotionValue<number>
}) {
  const range = [at, at + 0.07]
  const opacity = useTransform(progress, range, [0, 1])
  const x = useTransform(progress, range, [-36, 0])
  const scaleX = useTransform(progress, range, [1, 0])
  return (
    <div className="relative overflow-hidden rounded-xl bg-white/10 px-4 py-2.5 sm:py-3">
      <dt className="text-sm text-violet-100">{label}</dt>
      <motion.dd
        style={{ opacity, x }}
        className="truncate text-base font-bold sm:text-xl"
      >
        {value}
      </motion.dd>
      <motion.span
        aria-hidden
        style={{ scaleX }}
        className="absolute inset-x-4 bottom-3 h-5 origin-right rounded bg-white/15"
      />
    </div>
  )
}

/** A nota é lida conforme a página rola, e o lançamento se preenche. */
export function ScanStory() {
  const t = useTranslations('Landing')
  const locale = useLocale()
  const brl = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'BRL',
  })
  const section = useRef<HTMLElement>(null)
  const reduced = useReducedMotion()
  const { scrollYProgress } = useScroll({
    target: section,
    offset: ['start start', 'end end'],
  })
  const progress = useTransform(scrollYProgress, (at) => (reduced ? 1 : at))
  const beam = useTransform(progress, [0.05, 0.8], ['0%', '100%'])
  const beamOpacity = useTransform(progress, [0, 0.05, 0.8, 0.86], [0, 1, 1, 0])
  const tilt = useTransform(progress, [0, 0.8, 1], [-7, -2, 0])
  const done = useTransform(progress, [0.84, 0.92], [0, 1])
  const doneScale = useTransform(progress, [0.84, 0.92], [0.7, 1])

  return (
    <section
      ref={section}
      id="recursos"
      className="relative h-[320vh] bg-[#5a2be2] motion-reduce:h-auto"
    >
      <div className="sticky top-0 flex min-h-[100svh] flex-col justify-center overflow-hidden px-5 pb-6 pt-20 motion-reduce:static sm:px-8">
        <div className="mx-auto w-full max-w-6xl">
          <h2 className="max-w-3xl text-balance text-3xl font-black leading-[1.05] tracking-tight sm:text-5xl">
            {t('scanTitle')}
          </h2>
          <p className="mt-3 max-w-2xl text-base text-violet-50 sm:text-lg">
            {t('scanText')}
          </p>
          <div className="mt-5 grid grid-cols-[minmax(0,.85fr)_minmax(0,1fr)] items-center gap-4 sm:mt-10 sm:gap-10 lg:gap-20">
            <motion.div
              style={{ rotate: tilt }}
              className="relative mx-auto w-full max-w-xs overflow-hidden rounded-t-lg bg-[#fffdf8] p-3 text-[#1a0b47] shadow-[0_30px_60px_-20px_rgba(20,5,60,.7)] [clip-path:polygon(0_0,100%_0,100%_97%,95%_100%,90%_97%,85%_100%,80%_97%,75%_100%,70%_97%,65%_100%,60%_97%,55%_100%,50%_97%,45%_100%,40%_97%,35%_100%,30%_97%,25%_100%,20%_97%,15%_100%,10%_97%,5%_100%,0_97%)] sm:p-6"
            >
              <p className="text-center text-sm font-black sm:text-lg">
                {t('sampleStore')}
              </p>
              <p className="text-center text-xs text-[#1a0b47]/70 sm:text-sm">
                12/12/2026
              </p>
              <ul className="my-3 space-y-2.5 border-y-2 border-dashed border-[#1a0b47]/20 py-3 text-xs sm:my-5 sm:space-y-4 sm:py-5 sm:text-base">
                {ITEMS.map((item, index) => (
                  <li
                    key={item}
                    className="flex flex-wrap justify-between gap-x-2"
                  >
                    <span>{t(item)}</span>
                    <span className="tabular-nums">
                      {brl.format(PRICES[index])}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="flex flex-wrap justify-between gap-x-2 pb-5 text-sm font-black sm:text-xl">
                <span>{t('total')}</span>
                <span className="tabular-nums">{brl.format(TOTAL)}</span>
              </p>
              <motion.span
                aria-hidden
                style={{ top: beam, opacity: beamOpacity }}
                className="absolute inset-x-0 h-20 -translate-y-full border-b-4 border-[#ff8a2b] bg-gradient-to-t from-[#ff8a2b]/40 to-transparent"
              />
            </motion.div>
            <div className="min-w-0 space-y-2 sm:space-y-3">
              <dl className="space-y-2 sm:space-y-3">
                <Field
                  label={t('fieldStore')}
                  value={t('sampleStore')}
                  at={0.12}
                  progress={progress}
                />
                <Field
                  label={t('fieldDate')}
                  value="12/12/2026"
                  at={0.24}
                  progress={progress}
                />
                <Field
                  label={t('fieldItems')}
                  value={t('itemCount', { count: ITEMS.length })}
                  at={0.5}
                  progress={progress}
                />
                <Field
                  label={t('fieldTotal')}
                  value={brl.format(TOTAL)}
                  at={0.72}
                  progress={progress}
                />
              </dl>
              <motion.p
                style={{ opacity: done, scale: doneScale }}
                className="origin-left rounded-xl bg-[#ff8a2b] px-4 py-3 text-base font-black text-[#1a0b47] sm:text-xl"
              >
                {t('scanDone')}
              </motion.p>
            </div>
          </div>
          <p className="mt-4 text-sm text-violet-100">{t('sample')}</p>
        </div>
      </div>
    </section>
  )
}
