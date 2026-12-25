import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Check } from 'lucide-react'
import { getLocale, getTranslations } from 'next-intl/server'

import { MoneyWorld } from '@/components/diagnosis/money-world'
import { PendingDiagnosis } from '@/components/diagnosis/pending-diagnosis'
import { stepText, wholeMoney } from '@/components/diagnosis/step-text'
import { PageContainer, PageHeader } from '@/components/page-layout'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { isSubscriber } from '@/lib/billing-access'
import { RECORDS_GOAL, type Step } from '@/lib/diagnosis'
import { getDiagnosis, type DiagnosisProgress } from '@/lib/diagnosis-progress'
import { getNotificationUserId } from '@/lib/notifications'
import { syncCurrentUser } from '@/lib/sync-user'

/** Onde cada passo é feito no app. */
const places: Record<Step, string> = {
  record: '/transactions',
  cap: '/assistente',
  bill: '/',
  left: '/',
  save: '/cofrinho',
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Diagnosis')
  return { title: t('pageTitle') }
}

export default async function DiagnosisPage() {
  let userId = await getNotificationUserId()
  if (!userId) {
    // logo depois do cadastro, a conta ainda pode não existir no banco
    await syncCurrentUser()
    userId = await getNotificationUserId()
  }
  if (!userId) redirect('/sign-in?redirect_url=/diagnostico')
  const [t, diagnosis] = await Promise.all([
    getTranslations('Diagnosis'),
    getDiagnosis(userId),
  ])

  return (
    <PageContainer>
      <PageHeader title={t('pageTitle')} description={t('pageText')} />
      {diagnosis ? (
        <Progressed diagnosis={diagnosis} />
      ) : (
        <PendingDiagnosis subscriber={await isSubscriber(userId)}>
          <section className="rounded-3xl border bg-card p-6">
            <h2 className="text-lg font-bold">{t('emptyTitle')}</h2>
            <p className="mt-1 text-muted-foreground">{t('emptyText')}</p>
            <Button asChild className="mt-4 h-11 rounded-full px-6">
              <Link href="/inicio#diagnostico">{t('takeQuiz')}</Link>
            </Button>
          </section>
        </PendingDiagnosis>
      )}
    </PageContainer>
  )
}

async function Progressed({ diagnosis }: { diagnosis: DiagnosisProgress }) {
  const [t, locale] = await Promise.all([
    getTranslations('Diagnosis'),
    getLocale(),
  ])
  const { answers, result, activity, steps, percent, health, level } = diagnosis
  const { records, monthIncome, monthExpenses, saved, cap } = activity
  const money = wholeMoney(locale, answers.currency)
  const spending = answers.essentials + answers.extras
  const rows = [
    ['rowIn', answers.income, monthIncome],
    ['rowOut', spending, monthExpenses],
    ['rowLeft', result.left, monthIncome - monthExpenses],
  ] as const
  const now: Record<Step, string> = {
    record: t('recordsNow', { count: records, goal: RECORDS_GOAL }),
    cap: cap
      ? t('capNow', {
          spent: money.format(cap.spent),
          limit: money.format(cap.limit),
        })
      : t('capGone'),
    bill: t('billNow'),
    left: t('leftNow', { amount: money.format(monthIncome - monthExpenses) }),
    save: t('saveNow', { saved: money.format(saved) }),
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <div className="space-y-6">
        <section className="overflow-hidden rounded-3xl border bg-card">
          <MoneyWorld
            answers={answers}
            health={health}
            label={t('worldPicture', { score: health })}
            className="w-full rounded-none"
          />
          <div className="space-y-3 p-5">
            <h2 className="text-xl font-bold">{t(`level_${level}`)}</h2>
            <Progress
              value={percent}
              aria-label={t('planDone', { percent })}
              className="h-3"
              indicator="bg-violet-500"
            />
            <div className="flex flex-wrap justify-between gap-x-4 text-sm">
              <p className="font-semibold">{t('planDone', { percent })}</p>
              <p className="text-muted-foreground">
                {t('startScore', { score: result.score })}
              </p>
            </div>
          </div>
        </section>

        <section className="rounded-3xl border bg-card p-5">
          <table className="w-full text-sm tabular-nums">
            <caption className="mb-3 text-left text-lg font-bold">
              {t('thenNow')}
            </caption>
            <thead className="text-muted-foreground">
              <tr>
                <td />
                <th scope="col" className="pb-1 text-right font-medium">
                  {t('then')}
                </th>
                <th scope="col" className="pb-1 text-right font-medium">
                  {t('now')}
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map(([name, before, after]) => (
                <tr key={name} className="border-t">
                  <th scope="row" className="py-2.5 text-left font-medium">
                    {t(name)}
                  </th>
                  <td className="text-right">{money.format(before)}</td>
                  <td className="text-right font-bold">
                    {money.format(after)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-sm text-muted-foreground">{t('monthOpen')}</p>
        </section>
      </div>

      <section className="rounded-3xl border bg-card p-5">
        <h2 className="text-lg font-bold">{t('yourPlan')}</h2>
        <ol className="mt-2 divide-y">
          {steps.map(({ step, progress }) => {
            const done = progress === 1
            return (
              <li key={step}>
                <Link
                  href={places[step]}
                  className="flex gap-4 rounded-lg py-4 hover:bg-muted/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-500"
                >
                  <span
                    aria-hidden
                    className={
                      done
                        ? 'mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-emerald-600 text-white'
                        : 'mt-0.5 size-6 shrink-0 rounded-full border-2 border-muted-foreground/60'
                    }
                  >
                    {done && <Check className="size-4" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">
                      {stepText(t, step, {
                        leak: answers.leak,
                        monthly: result.monthly,
                        cap: cap?.limit ?? result.cap,
                        money,
                      })}
                    </span>
                    <span className="block text-sm text-muted-foreground">
                      {done && <b>{t('stepDone')}. </b>}
                      {!(done && step === 'bill') && now[step]}
                    </span>
                  </span>
                </Link>
              </li>
            )
          })}
        </ol>
      </section>
    </div>
  )
}
