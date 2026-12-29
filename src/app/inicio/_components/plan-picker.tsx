'use client'

import { useId, useRef, useState } from 'react'
import Link from 'next/link'
import { motion, useReducedMotion } from 'framer-motion'
import { Check } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'

import { TransitionLink } from '@/components/screen-transition'
import {
  featureCredits,
  intervals,
  plans,
  trialCredits,
  trialDays,
  type BillingInterval,
  type PaidPlan,
} from '@/lib/plan-catalog'
import { planChoicePath } from '@/lib/plan-choice'
import type { Offers } from '@/lib/plan-offers'
import { cn } from '@/lib/utils'

import { ReveillonBanner } from './reveillon-banner'

const OPTIONS = ['PREMIUM', 'DELUXE'] as const satisfies readonly PaidPlan[]

// Desativado junto com a seção "Quanto você usaria por mês?", no fim do arquivo.
// /** Usos que a pessoa consegue estimar, com um mês comum como ponto de partida. */
// const USES = [
//   { key: 'useReceipts', cost: featureCredits.scan, max: 60, step: 2, start: 6 },
//   { key: 'useChat', cost: featureCredits.chat, max: 200, step: 5, start: 20 },
//   {
//     key: 'useWhatsapp',
//     cost: featureCredits.whatsappText,
//     max: 40,
//     step: 1,
//     start: 2,
//   },
//   {
//     key: 'useInvoice',
//     cost: featureCredits.invoicePage,
//     max: 40,
//     step: 1,
//     start: 2,
//   },
// ] as const

const cta =
  'inline-flex min-h-12 w-full items-center justify-center rounded-2xl px-5 text-center text-base font-bold transition-colors focus-visible:outline focus-visible:outline-4 focus-visible:outline-white'

/** Leva o plano escolhido pelo cadastro até o pagamento. */
function ChooseLink({
  plan,
  months,
  signedIn,
  className,
}: {
  plan: PaidPlan
  months: BillingInterval
  signedIn: boolean
  className: string
}) {
  const t = useTranslations('PlanPicker')
  const path = planChoicePath({ plan, months })
  const label = t('choose', { plan: plans[plan].label })
  if (signedIn)
    return (
      <Link href={path} className={className}>
        {label}
      </Link>
    )
  return (
    <TransitionLink
      href={`/sign-up?redirect_url=${encodeURIComponent(path)}`}
      opening="signUp"
      className={className}
    >
      {label}
    </TransitionLink>
  )
}

/** Preços por período. */
export function PlanPicker({
  offers,
  newYear,
  signedIn,
}: {
  offers: Offers
  /** Ano da contagem de Réveillon; null fora da época. */
  newYear: number | null
  signedIn: boolean
}) {
  const t = useTranslations('PlanPicker')
  const locale = useLocale()
  const reduced = useReducedMotion()
  const id = useId()
  const periods = useRef<HTMLDivElement>(null)
  const [months, setMonths] = useState<BillingInterval>(1)
  // const [uses, setUses] = useState<number[]>(USES.map(({ start }) => start))
  const brl = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'BRL',
  })
  /** Quanto se paga a menos do que assinando mês a mês. */
  const saving = (plan: PaidPlan, period: BillingInterval) => {
    const monthly = offers[plan][1]?.amount
    const amount = offers[plan][period]?.amount
    if (!monthly || !amount) return 0
    return Math.max(0, Math.floor((1 - amount / (monthly * period)) * 100))
  }
  // const needed = USES.reduce((sum, { cost }, i) => sum + cost * uses[i], 0)
  // const fits = OPTIONS.find((plan) => needed <= plans[plan].credits)
  // const suggested = fits ?? 'DELUXE'
  // const limit = plans[suggested].credits

  return (
    <div>
      {newYear !== null && (
        <ReveillonBanner
          year={newYear}
          percent={Math.max(...OPTIONS.map((plan) => saving(plan, 12)))}
          onYearly={() => {
            setMonths(12)
            periods.current?.scrollIntoView({
              behavior: reduced ? 'auto' : 'smooth',
              block: 'center',
            })
          }}
        />
      )}
      <div
        ref={periods}
        role="radiogroup"
        aria-label={t('period')}
        className="mx-auto mt-8 grid max-w-lg grid-cols-3 rounded-2xl bg-white/10 p-1"
      >
        {intervals.map((period) => {
          const best = Math.max(...OPTIONS.map((plan) => saving(plan, period)))
          const active = months === period
          return (
            <label
              key={period}
              className="relative flex min-h-14 cursor-pointer flex-col items-center justify-center rounded-xl px-1 text-center font-bold leading-tight has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-white"
            >
              <input
                type="radio"
                name={`${id}-period`}
                value={period}
                checked={active}
                onChange={() => setMonths(period)}
                className="sr-only"
              />
              {active && (
                <motion.span
                  layoutId={reduced ? undefined : `${id}-period`}
                  transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  className="absolute inset-0 rounded-xl bg-white"
                />
              )}
              <span className={cn('relative', active && 'text-[#1a0b47]')}>
                {t(`period${period}`)}
              </span>
              {best > 0 && (
                <span
                  className={cn(
                    'relative text-[.8125rem] font-semibold',
                    active ? 'text-emerald-800' : 'text-emerald-300',
                  )}
                >
                  {t('upTo', { percent: best })}
                </span>
              )}
            </label>
          )
        })}
      </div>

      <div className="mx-auto mt-6 grid max-w-4xl gap-4 sm:grid-cols-2 sm:gap-5">
        {OPTIONS.map((plan) => {
          const { credits, label } = plans[plan]
          const offer = offers[plan][months]
          const percent = saving(plan, months)
          const deluxe = plan === 'DELUXE'
          return (
            <section
              key={plan}
              aria-label={label}
              className={cn(
                'flex min-w-0 flex-col rounded-[1.75rem] p-6 sm:p-7',
                deluxe ? 'bg-[#5a2be2]' : 'bg-[#26135f]',
              )}
            >
              <div className="flex min-h-8 flex-wrap items-center justify-between gap-2">
                <h3 className="text-2xl font-extrabold">{label}</h3>
                {percent > 0 && (
                  <span className="rounded-full bg-emerald-300 px-3 py-1 text-sm font-bold text-emerald-950">
                    {t('percentOff', { percent })}
                  </span>
                )}
              </div>
              <p className="mt-1 text-violet-100">
                {t(deluxe ? 'deluxeFor' : 'premiumFor')}
              </p>
              <div className="my-5 min-h-[5rem]" aria-live="polite">
                {offer ? (
                  <>
                    <p className="flex flex-wrap items-baseline gap-x-2">
                      <span className="text-[2.75rem] font-black leading-none tracking-tight tabular-nums">
                        {brl.format(offer.amount / 100)}
                      </span>
                      <span className="text-violet-100">
                        {t('every', { months })}
                      </span>
                    </p>
                    <p className="mt-2 text-violet-100">
                      {months === 1
                        ? t('cancelAnytime')
                        : t('equals', {
                            price: brl.format(offer.amount / 100 / months),
                          })}
                    </p>
                  </>
                ) : (
                  <p className="text-violet-100">{t('noPrice')}</p>
                )}
              </div>
              <ChooseLink
                plan={plan}
                months={months}
                signedIn={signedIn}
                className={cn(
                  cta,
                  deluxe
                    ? 'bg-[#ff8a2b] text-[#1a0b47] hover:bg-[#ffa65c]'
                    : 'bg-white text-[#1a0b47] hover:bg-violet-100',
                )}
              />
              <ul className="mt-6 space-y-3">
                {[
                  <b key="credits">{t('credits', { credits })}</b>,
                  t('worth', {
                    receipts: Math.floor(credits / featureCredits.scan),
                    answers: Math.floor(credits / featureCredits.chat),
                  }),
                  t('voice'),
                  t('tools'),
                  t('cardStyles'),
                  ...(deluxe ? [t('reminders')] : []),
                ].map((line, i) => (
                  <li key={i} className="flex gap-3">
                    <Check
                      aria-hidden
                      className="mt-0.5 size-5 shrink-0 text-emerald-300"
                    />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </section>
          )
        })}
      </div>

      {!signedIn && (
        <div className="mx-auto mt-5 flex max-w-4xl flex-wrap items-center justify-between gap-4 rounded-[1.75rem] border-2 border-dashed border-violet-300/40 px-6 py-5">
          <p className="min-w-0 flex-1 basis-64">
            <b className="block text-lg">{t('trialTitle')}</b>
            {t('trialText', { days: trialDays, credits: trialCredits })}
          </p>
          <TransitionLink
            href="/sign-up"
            opening="signUp"
            className={cn(
              cta,
              'border-2 border-violet-200/60 hover:bg-white/10 sm:w-auto',
            )}
          >
            {t('trialStart')}
          </TransitionLink>
        </div>
      )}

      {/* Seção "Quanto você usaria por mês?" desativada. Para voltar, descomente
          aqui, USES e os valores no começo do componente.
      <div className="mt-16 grid items-start gap-8 lg:grid-cols-[1.3fr_1fr] lg:gap-14">
        <div>
          <h3 className="text-2xl font-extrabold sm:text-3xl">
            {t('usesTitle')}
          </h3>
          <p className="mt-2 max-w-prose text-violet-100">{t('usesText')}</p>
          <div className="mt-6 space-y-5">
            {USES.map(({ key, cost, max, step }, i) => (
              <label key={key} className="block">
                <span className="flex items-baseline justify-between gap-4">
                  <span className="font-semibold">{t(key)}</span>
                  <output className="text-xl font-black tabular-nums">
                    {uses[i]}
                  </output>
                </span>
                <input
                  type="range"
                  min={0}
                  max={max}
                  step={step}
                  value={uses[i]}
                  onChange={(event) => {
                    const value = Number(event.target.value)
                    setUses((all) =>
                      all.map((old, j) => (j === i ? value : old)),
                    )
                  }}
                  className="block h-9 w-full cursor-pointer accent-[#ff8a2b] focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
                />
                <span className="block text-sm text-violet-200">
                  {t('costEach', { credits: cost })}
                </span>
              </label>
            ))}
          </div>
          <p className="mt-6 text-sm leading-relaxed text-violet-200">
            {t('otherCosts', {
              savings: featureCredits.savings,
              audio: featureCredits.whatsappAudio,
              receipt: featureCredits.whatsappReceipt,
            })}
          </p>
        </div>
        <div className="rounded-[1.75rem] bg-[#f3eeff] p-6 text-[#1a0b47] sm:p-7 lg:sticky lg:top-24">
          <p className="font-semibold">{t('youUse')}</p>
          <p className="mt-1 text-4xl font-black tracking-tight tabular-nums">
            {t('usedCredits', { credits: needed })}
          </p>
          <div
            aria-hidden
            className="mt-4 h-3 overflow-hidden rounded-full bg-[#1a0b47]/15"
          >
            <div
              className={cn(
                'h-full origin-left rounded-full transition-transform duration-300',
                fits ? 'bg-[#5a2be2]' : 'bg-[#ff8a2b]',
              )}
              style={{ transform: `scaleX(${Math.min(1, needed / limit)})` }}
            />
          </div>
          <p className="mb-5 mt-3 min-h-[3.25rem]" aria-live="polite">
            {t(fits ? 'usesFit' : 'usesOver', {
              plan: plans[suggested].label,
              limit,
            })}
          </p>
          <ChooseLink
            plan={suggested}
            months={months}
            signedIn={signedIn}
            className={cn(
              cta,
              'bg-[#1a0b47] text-white hover:bg-[#3a1899] focus-visible:outline-[#ff8a2b]',
            )}
          />
        </div>
      </div>
      */}
    </div>
  )
}
