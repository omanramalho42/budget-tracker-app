import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { getLocale, getTranslations } from 'next-intl/server'
import { PageContainer, PageHeader } from '@/components/page-layout'
import { Button } from '@/components/ui/button'
import { getNotificationUserId } from '@/lib/notifications'
import { billingOverview } from '@/lib/billing-access'
import {
  featureCredits,
  intervals,
  plans,
  refundDays,
  trialCredits,
  trialDays,
  type PaidPlan,
} from '@/lib/plan-catalog'
import { planOffers } from '@/lib/stripe-billing'
import { getPriceConsent } from '@/services/microservice/prices'
import { microserviceEnabled } from '@/services/microservice/request'
import {
  manageSubscription,
  startSubscription,
  stopSharingPrices,
} from './actions'

async function sharesPrices(userId: string) {
  if (!microserviceEnabled()) return false
  try {
    return (await getPriceConsent(userId)).enabled
  } catch {
    return false
  }
}

async function loadOffers(plan: PaidPlan) {
  try {
    return await planOffers(plan)
  } catch (error) {
    console.error('Preços da Stripe indisponíveis', plan, error)
    return {}
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Plans')
  return { title: t('title') }
}

export default async function PlansPage({
  searchParams,
}: {
  searchParams: { pagamento?: string }
}) {
  const userId = await getNotificationUserId()
  if (!userId) redirect('/sign-in')
  const [t, locale, { account, access, remaining }, PREMIUM, DELUXE] =
    await Promise.all([
      getTranslations('Plans'),
      getLocale(),
      billingOverview(userId),
      loadOffers('PREMIUM'),
      loadOffers('DELUXE'),
    ])
  const offers = { PREMIUM, DELUXE }
  const missingPrices = Object.values(offers).some(
    (offer) => !Object.keys(offer).length,
  )
  const brl = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'BRL',
  })
  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeZone: 'America/Fortaleza',
  })
  const stripeReady = Boolean(
    process.env.STRIPE_SECRET_KEY &&
    process.env.STRIPE_BILLING_APP_URL &&
    process.env.STRIPE_WEBHOOK_SECRET,
  )
  const sharing = !access && (await sharesPrices(userId))
  const plan = access?.plan
  const paid = plan === 'PREMIUM' || plan === 'DELUXE'
  const lastPeriod =
    paid && account.cancelAtPeriodEnd ? account.paidThrough : null
  const activeLabel = paid
    ? plans[plan].label
    : plan === 'TRIAL'
      ? t('trial')
      : plan === 'GRANT'
        ? t('granted')
        : t('noPlan')

  return (
    <PageContainer>
      <PageHeader title={t('title')} description={t('description')} />
      {searchParams.pagamento === 'confirmando' && (
        <p role="status" className="mb-4 rounded-xl border bg-card p-4 text-sm">
          {t('confirming')}
        </p>
      )}
      {searchParams.pagamento === 'erro' && (
        <p
          role="alert"
          className="mb-4 rounded-xl bg-rose-500/10 p-4 text-sm text-rose-700 dark:text-rose-300"
        >
          {t('stripeFailed')}
        </p>
      )}
      <section className="space-y-2 rounded-xl border bg-card p-5">
        <h2 className="text-lg font-semibold">{activeLabel}</h2>
        <p>
          {access
            ? t('balance', { remaining, limit: access.limit })
            : t('noBalance')}
        </p>
        {lastPeriod && (
          <p className="text-sm">
            {t('endsOn', { date: date.format(lastPeriod) })}
          </p>
        )}
        {access && !(lastPeriod && access.end >= lastPeriod) && (
          <p className="text-sm text-muted-foreground">
            {t(plan === 'TRIAL' ? 'trialEnds' : 'renews', {
              date: date.format(access.end),
            })}
          </p>
        )}
        <p className="text-sm text-muted-foreground">
          {t('about', { credits: trialCredits, days: trialDays })}
        </p>
        <p className="text-sm text-muted-foreground">
          {t('cancelPolicy', { days: refundDays })}
        </p>
        {account.stripeCustomerId && (
          <form action={manageSubscription}>
            <Button variant="outline" disabled={!stripeReady}>
              {t('manage')}
            </Button>
          </form>
        )}
      </section>
      {sharing && (
        <form
          action={stopSharingPrices}
          className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-5 text-sm"
        >
          <p className="min-w-0 flex-1 basis-60">{t('sharingPrices')}</p>
          <Button variant="outline">{t('stopSharing')}</Button>
        </form>
      )}
      {!stripeReady && (
        <p className="mt-4 text-sm text-muted-foreground">{t('unavailable')}</p>
      )}
      {missingPrices && (
        <p role="alert" className="mt-4 text-sm text-muted-foreground">
          {t('pricesUnavailable')}
        </p>
      )}
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {(['PREMIUM', 'DELUXE'] as const).map((option) => (
          <section
            key={option}
            className="space-y-3 rounded-xl border bg-card p-5"
          >
            <h2 className="text-xl font-semibold">{plans[option].label}</h2>
            <p>{t('perMonth', { credits: plans[option].credits })}</p>
            <p className="text-sm text-muted-foreground">{t('voice')}</p>
            {intervals.map((months) => {
              const offer = offers[option][months]
              return (
                offer && (
                  <form
                    key={months}
                    action={startSubscription}
                    className="flex flex-wrap items-center justify-between gap-2 border-t pt-3"
                  >
                    <input type="hidden" name="plan" value={option} />
                    <input type="hidden" name="months" value={months} />
                    <span>
                      {t('price', {
                        price: brl.format(offer.amount / 100),
                        months,
                      })}
                    </span>
                    <Button disabled={!stripeReady || paid}>
                      {t('subscribe')}
                    </Button>
                  </form>
                )
              )
            })}
          </section>
        ))}
      </div>
      <p className="my-6 text-sm text-muted-foreground">
        {t('costs', {
          chat: featureCredits.chat,
          savings: featureCredits.savings,
          scan: featureCredits.scan,
          invoicePage: featureCredits.invoicePage,
          text: featureCredits.whatsappText,
          audio: featureCredits.whatsappAudio,
          receipt: featureCredits.whatsappReceipt,
        })}
      </p>
    </PageContainer>
  )
}
