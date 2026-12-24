'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Check, Loader2 } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { useFormStatus } from 'react-dom'

import { startSubscription } from '@/app/(dashboard)/planos/actions'
import { Button } from '@/components/ui/button'
import {
  featureCredits,
  intervals,
  plans,
  type BillingInterval,
  type PaidPlan,
} from '@/lib/plan-catalog'
import type { PlanOffers } from '@/lib/stripe-prices'
import { cn } from '@/lib/utils'

const OPTIONS = ['PREMIUM', 'DELUXE'] as const satisfies readonly PaidPlan[]

const cta =
  'h-12 w-full rounded-2xl text-base font-semibold focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2'

/** O botão trava no primeiro clique, até a Stripe abrir. */
function SubscribeButton({
  disabled,
  className,
}: {
  disabled: boolean
  className: string
}) {
  const t = useTranslations('PlanPicker')
  const { pending } = useFormStatus()
  return (
    <Button disabled={disabled || pending} className={className}>
      {pending && <Loader2 aria-hidden className="mr-2 size-4 animate-spin" />}
      {t(pending ? 'opening' : 'subscribe')}
    </Button>
  )
}

/** Preços dos planos por período, na página pública, em /planos e no aviso. */
export function PlanPicker({
  offers,
  mode,
  disabled = false,
  className,
}: {
  offers: Record<PaidPlan, PlanOffers>
  /** `signup` leva o visitante ao cadastro; `checkout` abre a Stripe. */
  mode: 'signup' | 'checkout'
  disabled?: boolean
  className?: string
}) {
  const t = useTranslations('PlanPicker')
  const locale = useLocale()
  const [months, setMonths] = useState<BillingInterval>(1)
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

  return (
    <div className={className}>
      <div
        role="radiogroup"
        aria-label={t('period')}
        className="mx-auto grid max-w-md grid-cols-3 gap-1 rounded-2xl bg-muted p-1"
      >
        {intervals.map((period) => {
          const best = Math.max(...OPTIONS.map((plan) => saving(plan, period)))
          return (
            <label
              key={period}
              className={cn(
                'flex min-h-12 cursor-pointer flex-col items-center justify-center rounded-xl px-2 text-center text-sm font-semibold text-muted-foreground transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-violet-500',
                months === period && 'bg-background text-foreground shadow-sm',
              )}
            >
              <input
                type="radio"
                name="plan-period"
                value={period}
                checked={months === period}
                onChange={() => setMonths(period)}
                className="sr-only"
              />
              {t(`period${period}`)}
              {best > 0 && (
                <span className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
                  {t('upTo', { percent: best })}
                </span>
              )}
            </label>
          )
        })}
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {OPTIONS.map((plan) => {
          const { credits, label } = plans[plan]
          const offer = offers[plan][months]
          const highlight = plan === 'DELUXE'
          const button = cn(
            cta,
            highlight
              ? 'bg-violet-600 text-white hover:bg-violet-700'
              : 'bg-foreground text-background hover:bg-foreground/85',
          )
          return (
            <section
              key={plan}
              aria-label={label}
              className={cn(
                'flex min-w-0 flex-col rounded-3xl border bg-card p-6 text-card-foreground',
                highlight && 'border-violet-500 ring-1 ring-violet-500',
              )}
            >
              <h3 className="text-lg font-bold">{label}</h3>
              <p className="text-sm text-muted-foreground">
                {t(plan === 'DELUXE' ? 'deluxeFor' : 'premiumFor')}
              </p>
              <div className="my-5 min-h-[4.75rem]" aria-live="polite">
                {offer ? (
                  <>
                    <p className="flex flex-wrap items-baseline gap-x-2">
                      <span className="text-4xl font-extrabold tabular-nums tracking-tight">
                        {brl.format(offer.amount / 100)}
                      </span>
                      <span className="text-sm text-muted-foreground">
                        {t('every', { months })}
                      </span>
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {months === 1
                        ? t('cancelAnytime')
                        : t('equals', {
                            price: brl.format(offer.amount / 100 / months),
                          })}
                    </p>
                  </>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    {t('noPrice')}
                  </p>
                )}
              </div>
              <ul className="mb-6 space-y-2.5 text-sm">
                {[
                  t('credits', { credits }),
                  t('worth', {
                    receipts: Math.floor(credits / featureCredits.scan),
                    answers: Math.floor(credits / featureCredits.chat),
                  }),
                  t('voice'),
                  t('tools'),
                ].map((line) => (
                  <li key={line} className="flex gap-2.5">
                    <Check
                      aria-hidden
                      className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                    />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-auto">
                {mode === 'signup' ? (
                  <Button asChild className={button}>
                    <Link href="/sign-up?redirect_url=/planos">
                      {t('choose', { plan: label })}
                    </Link>
                  </Button>
                ) : (
                  <form action={startSubscription}>
                    <input type="hidden" name="plan" value={plan} />
                    <input type="hidden" name="months" value={months} />
                    <SubscribeButton
                      disabled={disabled || !offer}
                      className={button}
                    />
                  </form>
                )}
              </div>
            </section>
          )
        })}
      </div>
    </div>
  )
}
