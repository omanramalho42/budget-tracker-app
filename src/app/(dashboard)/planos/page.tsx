import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { getLocale, getTranslations } from 'next-intl/server'
import { PageContainer, PageHeader } from '@/components/page-layout'
import { PendingDiagnosis } from '@/components/diagnosis/pending-diagnosis'
import { PlanCards } from '@/components/plans/plan-cards'
import { TrustSeals } from '@/components/plans/trust-seals'
import { Button } from '@/components/ui/button'
import { getNotificationUserId } from '@/lib/notifications'
import { billingOverview, ownedPlan } from '@/lib/billing-access'
import {
  featureCredits,
  plans,
  refundDays,
  trialCredits,
  trialDays,
} from '@/lib/plan-catalog'
import { readPlanChoice } from '@/lib/plan-choice'
import { allOffers, stripeReady } from '@/lib/plan-offers'
import { quizOfferEnd } from '@/lib/quiz-offer'
import { confirmPayment } from '@/lib/stripe-billing'
import { syncCurrentUser } from '@/lib/sync-user'
import { getPriceConsent } from '@/services/microservice/prices'
import { microserviceEnabled } from '@/services/microservice/request'
import { manageSubscription, stopSharingPrices } from './actions'

async function sharesPrices(userId: string) {
  if (!microserviceEnabled()) return false
  try {
    return (await getPriceConsent(userId)).enabled
  } catch {
    return false
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Plans')
  return { title: t('title') }
}

export default async function PlansPage({
  searchParams,
}: {
  searchParams: { pagamento?: string; plano?: string; meses?: string }
}) {
  let userId = await getNotificationUserId()
  if (!userId) {
    // logo depois do cadastro, a conta ainda pode não existir no banco
    await syncCurrentUser()
    userId = await getNotificationUserId()
  }
  if (!userId) redirect('/sign-in?redirect_url=/planos')
  if (searchParams.pagamento === 'confirmando') {
    try {
      await confirmPayment(userId)
    } catch (error) {
      console.error('Pagamento ainda não confirmado', error)
    }
  }
  const [t, locale, { account, access, remaining }, owned, offers, offerEnd] =
    await Promise.all([
      getTranslations('Plans'),
      getLocale(),
      billingOverview(userId),
      ownedPlan(userId),
      allOffers(),
      quizOfferEnd(userId),
    ])
  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeZone: 'America/Fortaleza',
  })
  const ready = stripeReady()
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
    <PageContainer data-tour="page">
      <PageHeader title={t('title')} description={t('description')} />
      {searchParams.pagamento === 'confirmando' && (
        <p role="status" className="mb-4 rounded-xl border bg-card p-4 text-sm">
          {t(owned && !owned.pending ? 'confirmed' : 'confirming')}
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
      <PendingDiagnosis
        subscriber={Boolean(access) && plan !== 'TRIAL'}
        onPlansPage
      />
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
        {account.stripeCustomerId && !owned && (
          <form action={manageSubscription}>
            <Button variant="outline" disabled={!ready}>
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
      <div className="mt-6">
        <PlanCards
          offers={offers}
          offerEnd={offerEnd}
          owned={owned}
          stripeReady={ready}
          chosen={
            searchParams.pagamento === 'confirmando'
              ? null
              : readPlanChoice(searchParams)
          }
        />
      </div>
      <TrustSeals className="mt-8" />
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
