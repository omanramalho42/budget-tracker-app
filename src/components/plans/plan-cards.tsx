'use client'

import { useState } from 'react'
import { Check, Loader2 } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { useFormStatus } from 'react-dom'

import {
  manageSubscription,
  startSubscription,
} from '@/app/(dashboard)/planos/actions'
import { Button } from '@/components/ui/button'
import {
  intervals,
  offerPrice,
  plans,
  type BillingInterval,
  type PaidPlan,
} from '@/lib/plan-catalog'
import type { PlanChoice } from '@/lib/plan-choice'
import type { Offers } from '@/lib/plan-offers'
import { cn } from '@/lib/utils'

import { OfferCountdown, useOfferTime } from './offer-countdown'

/** Assinatura que a pessoa já tem. `pending` é a que espera um pagamento. */
export type OwnedPlan = { plan: PaidPlan; pending: boolean } | null

/** Trava depois do primeiro clique, para não pedir duas cobranças. */
export function SubmitButton({
  children,
  ...props
}: React.ComponentProps<typeof Button>) {
  const { pending } = useFormStatus()
  return (
    <Button {...props} disabled={props.disabled || pending}>
      {pending && <Loader2 aria-hidden className="mr-2 size-4 animate-spin" />}
      {children}
    </Button>
  )
}

/** Planos à venda. Quem já assina vê o seu marcado e não consegue comprar outro. */
export function PlanCards({
  offers,
  owned,
  stripeReady,
  offerEnd = null,
  chosen: arrived = null,
}: {
  offers: Offers
  owned: OwnedPlan
  stripeReady: boolean
  /** Quando acaba a oferta do diagnóstico, se há uma. */
  offerEnd?: number | null
  /** Plano escolhido na página pública, antes de ter conta. */
  chosen?: PlanChoice | null
}) {
  const t = useTranslations('Plans')
  const o = useTranslations('QuizOffer')
  const locale = useLocale()
  const options = ['PREMIUM', 'DELUXE'] as const
  const periods = intervals.filter((months) =>
    options.some((plan) => offers[plan][months]),
  )
  const [chosen, setChosen] = useState<BillingInterval>(
    arrived?.months ?? 1,
  )
  const months = periods.includes(chosen) ? chosen : periods[0]
  const brl = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'BRL',
  })

  const left = useOfferTime(owned ? null : offerEnd)
  const discounted = left !== 0

  const waiting =
    !owned && arrived ? offers[arrived.plan][arrived.months] : undefined

  return (
    <div className="space-y-5">
      <OfferCountdown left={left} />
      {arrived && waiting && (
        <form
          action={startSubscription}
          className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border-2 border-violet-500 bg-violet-500/10 p-5"
        >
          <input type="hidden" name="plan" value={arrived.plan} />
          <input type="hidden" name="months" value={arrived.months} />
          <div className="min-w-0 flex-1 basis-56">
            <h2 className="text-lg font-bold">
              {t('chosenTitle', { plan: plans[arrived.plan].label })}
            </h2>
            <p className="mt-1 text-sm">
              {t('chosenPrice', {
                price: brl.format(
                  (discounted ? offerPrice(waiting.amount) : waiting.amount) /
                    100,
                ),
                per: discounted
                  ? o('firstPayment', {
                      price: brl.format(waiting.amount / 100),
                      per: t('per', { months: arrived.months }),
                    })
                  : t('per', { months: arrived.months }),
              })}
            </p>
          </div>
          <SubmitButton
            disabled={!stripeReady}
            className="h-12 rounded-full bg-violet-600 px-6 text-white hover:bg-violet-700"
          >
            {t('chosenPay')}
          </SubmitButton>
        </form>
      )}
      {owned && (
        <div
          className={cn(
            'flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-sm',
            owned.pending && 'border-amber-500/50 bg-amber-500/10',
          )}
        >
          <p className="min-w-0 flex-1 basis-56">
            {t(owned.pending ? 'paymentPending' : 'alreadySubscribed', {
              plan: plans[owned.plan].label,
            })}
          </p>
          <form action={manageSubscription}>
            <SubmitButton variant="outline" disabled={!stripeReady}>
              {t(owned.pending ? 'fixPayment' : 'manage')}
            </SubmitButton>
          </form>
        </div>
      )}
      {periods.length > 1 && (
        <div
          role="group"
          aria-label={t('period')}
          className="mx-auto flex w-full max-w-sm rounded-full border bg-muted/50 p-1"
        >
          {periods.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={value === months}
              onClick={() => setChosen(value)}
              className={cn(
                'min-h-11 flex-1 rounded-full px-2 text-sm font-semibold text-muted-foreground transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-500',
                value === months && 'bg-violet-600 text-white shadow',
              )}
            >
              {t(`period${value}`)}
            </button>
          ))}
        </div>
      )}
      {months ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {options.map((plan) => {
            const offer = offers[plan][months]
            const monthly = offers[plan][1]
            const saved =
              offer && monthly && months > 1
                ? Math.floor(
                    (1 - offer.amount / (monthly.amount * months)) * 100,
                  )
                : 0
            const mine = owned?.plan === plan
            return (
              <section
                key={plan}
                className={cn(
                  'flex flex-col gap-4 rounded-3xl border bg-card p-5 text-left',
                  plan === 'DELUXE' && 'border-violet-500/60',
                  mine && 'border-emerald-500/60',
                )}
              >
                <div className="flex min-h-7 flex-wrap items-center justify-between gap-2">
                  <h3 className="text-lg font-bold">{plans[plan].label}</h3>
                  {mine ? (
                    <span className="rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                      {t('yourPlan')}
                    </span>
                  ) : (
                    saved > 0 && (
                      <span className="rounded-full bg-violet-500/15 px-2.5 py-1 text-xs font-semibold text-violet-800 dark:text-violet-200">
                        {t('save', { percent: saved })}
                      </span>
                    )
                  )}
                </div>
                {offer ? (
                  <p>
                    {discounted && (
                      <s className="mr-2 text-muted-foreground tabular-nums">
                        {brl.format(offer.amount / 100)}
                      </s>
                    )}
                    <span className="text-3xl font-extrabold tracking-tight tabular-nums">
                      {brl.format(
                        (discounted ? offerPrice(offer.amount) : offer.amount) /
                          100,
                      )}
                    </span>{' '}
                    <span className="text-sm text-muted-foreground">
                      {discounted
                        ? o('firstPayment', {
                            price: brl.format(offer.amount / 100),
                            per: t('per', { months }),
                          })
                        : t('per', { months })}
                    </span>
                  </p>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    {t('periodUnavailable')}
                  </p>
                )}
                <ul className="flex-1 space-y-2 text-sm">
                  {[
                    t('perMonth', { credits: plans[plan].credits }),
                    t('voice'),
                    t('allTools'),
                    t('cardStyles'),
                    ...(plan === 'DELUXE' ? [t('reminders')] : []),
                  ].map((text) => (
                    <li key={text} className="flex gap-2">
                      <Check
                        aria-hidden
                        className="mt-0.5 size-4 shrink-0 text-violet-600 dark:text-violet-300"
                      />
                      {text}
                    </li>
                  ))}
                </ul>
                {!owned && offer && (
                  <form action={startSubscription}>
                    <input type="hidden" name="plan" value={plan} />
                    <input type="hidden" name="months" value={months} />
                    <SubmitButton
                      disabled={!stripeReady}
                      aria-label={t('subscribeTo', { plan: plans[plan].label })}
                      className="h-12 w-full rounded-full bg-violet-600 text-white hover:bg-violet-700"
                    >
                      {t('subscribe')}
                    </SubmitButton>
                  </form>
                )}
              </section>
            )
          })}
        </div>
      ) : (
        <p role="alert" className="text-sm text-muted-foreground">
          {t('pricesUnavailable')}
        </p>
      )}
      {!stripeReady && (
        <p className="text-sm text-muted-foreground">{t('unavailable')}</p>
      )}
    </div>
  )
}
