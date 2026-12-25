'use client'

import { useRef, useState } from 'react'
import Link from 'next/link'
import { motion, useInView, useReducedMotion } from 'framer-motion'
import { useTranslations } from 'next-intl'

import { cn } from '@/lib/utils'

import { Amount, useBrl } from './flow-motion'
import { MoneyButton } from './money-button'

/** Hábitos comuns: vezes por mês e preço de exemplo. */
const HABITS = [
  ['worthCoffee', '☕', 20, 8],
  ['worthDelivery', '🍔', 4, 45],
  ['worthRide', '🚗', 6, 18],
  ['worthSnack', '🍫', 12, 6.5],
] as const
const MOST = HABITS.reduce((sum, [, , times, price]) => sum + times * price, 0)

const focus =
  'focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-[#5a2be2]'
const spring = { type: 'spring', stiffness: 120, damping: 17 } as const

/** O preço do plano ao lado dos pequenos gastos de todo dia. */
export function WorthIt({
  monthly,
  days,
  signedIn,
}: {
  /** Preço mensal do plano mais em conta, em reais. */
  monthly: number
  days: number
  signedIn: boolean
}) {
  const t = useTranslations('Landing')
  const brl = useBrl()
  const reduced = useReducedMotion()
  const board = useRef<HTMLDivElement>(null)
  const seen = useInView(board, { once: true, amount: 0.4 })
  const [picked, setPicked] = useState([true, true, false, false])
  const total = HABITS.reduce(
    (sum, [, , times, price], i) => sum + (picked[i] ? times * price : 0),
    0,
  )
  const bars = [
    [t('worthSum'), total, 'bg-[#ff8a2b]'],
    [t('worthMonny'), monthly, 'bg-[#5a2be2]'],
  ] as const

  return (
    <section className="bg-[#6ff0d0] px-5 py-16 text-[#1a0b47] sm:px-8 sm:py-24">
      <div className="mx-auto grid max-w-6xl items-center gap-10 lg:grid-cols-2 lg:gap-16">
        <div>
          <h2 className="text-balance text-4xl font-black leading-[1.05] tracking-tight sm:text-5xl">
            {t('worthTitle')}
          </h2>
          <p className="mt-4 max-w-md text-lg">
            {t('worthText', { price: brl.format(monthly) })}
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
            {signedIn ? (
              <Link
                href="/"
                className={cn(
                  focus,
                  'inline-flex min-h-14 items-center rounded-2xl bg-[#1a0b47] px-7 text-lg font-bold text-white',
                )}
              >
                {t('openApp')}
              </Link>
            ) : (
              <MoneyButton
                href="/sign-up"
                skin="bg-[#1a0b47]"
                className={cn(
                  focus,
                  'min-h-14 px-7 text-lg font-bold text-white',
                )}
              >
                {t('worthTry', { days })}
              </MoneyButton>
            )}
            <a
              href="#precos"
              className={cn(
                focus,
                'inline-flex min-h-11 items-center rounded font-bold underline underline-offset-4',
              )}
            >
              {t('worthPrices')}
            </a>
          </div>
          {!signedIn && <p className="mt-4 max-w-md">{t('worthJudge')}</p>}
        </div>

        <div ref={board} className="rounded-[2rem] bg-white p-5 sm:p-8">
          <div
            role="group"
            aria-label={t('worthHabits')}
            className="grid grid-cols-2 gap-2 sm:gap-3"
          >
            {HABITS.map(([name, icon, times, price], i) => (
              <motion.button
                key={name}
                type="button"
                aria-pressed={picked[i]}
                whileTap={reduced ? undefined : { scale: 0.94 }}
                onClick={() =>
                  setPicked((all) => all.map((on, j) => (j === i ? !on : on)))
                }
                className={cn(
                  focus,
                  'flex min-h-16 touch-manipulation items-center gap-3 rounded-2xl px-3 py-2 text-left transition-colors sm:px-4',
                  picked[i] ? 'bg-[#1a0b47] text-white' : 'bg-[#f3eeff]',
                )}
              >
                <motion.span
                  aria-hidden
                  animate={
                    reduced
                      ? undefined
                      : { rotate: picked[i] ? [0, -18, 12, 0] : 0 }
                  }
                  className="text-2xl"
                >
                  {icon}
                </motion.span>
                <span className="min-w-0 leading-tight">
                  <b className="block">{t(name)}</b>
                  <span className="text-sm tabular-nums opacity-80">
                    {t('worthTimes', {
                      count: times,
                      price: brl.format(price),
                    })}
                  </span>
                </span>
              </motion.button>
            ))}
          </div>

          <dl className="mt-6 space-y-4">
            {bars.map(([name, value, color]) => (
              <div key={name}>
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="font-semibold">{name}</dt>
                  <dd className="text-2xl font-black tabular-nums tracking-tight sm:text-3xl">
                    <Amount value={value} />
                  </dd>
                </div>
                <div
                  aria-hidden
                  className="mt-1.5 h-6 overflow-hidden rounded-lg bg-[#f3eeff]"
                >
                  <motion.div
                    initial={false}
                    animate={{ width: `${(seen ? value / MOST : 0) * 100}%` }}
                    transition={reduced ? { duration: 0 } : spring}
                    className={cn('h-full rounded-lg', color)}
                  />
                </div>
              </div>
            ))}
          </dl>
          <p className="mt-5 text-lg font-bold" aria-live="polite">
            {total > 0 && total < monthly
              ? t('worthLess')
              : t('worthMonths', { count: Math.floor(total / monthly) })}
          </p>
          <p className="mt-1 text-sm text-[#1a0b47]/75">{t('worthSample')}</p>
        </div>
      </div>
    </section>
  )
}
