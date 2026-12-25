'use client'

import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { toast } from 'sonner'

import { Medal } from '@/components/achievements/medal'
import { Monny } from '@/components/monny'
import { useTrailChoice } from '@/components/trail/use-trail'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { ACHIEVEMENT_PLACES } from '@/lib/achievements'
import { monnyArt } from '@/lib/monny-art'
import { featureCredits } from '@/lib/plan-catalog'
import { groupOf, type StepGroup, type TrailStep } from '@/lib/trail'

import CreateTransactionDialog from '../../_components/create-transaction-dialog'
import ImportInvoiceButton from '../../_components/import-invoice-button'

const main =
  'h-12 w-full rounded-full bg-white font-bold text-[#1a0b47] hover:bg-white/90'
const other =
  'h-12 w-full rounded-full bg-white/15 font-bold text-white hover:bg-white/25'

/** O passo de agora, com o botão que leva direto à ferramenta. */
export function CurrentStep({
  step,
  done,
  total,
  canSkip,
}: {
  /** null quando a trilha acabou */
  step: TrailStep | null
  done: number
  total: number
  canSkip: boolean
}) {
  const t = useTranslations('Trail')
  const tAchievements = useTranslations('Achievements')
  const { mutate, isPending } = useTrailChoice()
  const group = step && groupOf(step)
  return (
    <section className="rounded-3xl bg-[#1d1140] bg-[radial-gradient(ellipse_90%_60%_at_50%_0%,#5b35a0,transparent)] p-5 text-white sm:p-6 lg:sticky lg:top-24">
      {/* o guia aponta só para cá: o cartão inteiro não deixa espaço no celular */}
      <div data-tour="trail-now">
        <p className="flex items-baseline justify-between gap-3 text-sm font-semibold">
          <span>{t(step ? 'now' : 'title')}</span>
          <span className="tabular-nums">{t('progress', { done, total })}</span>
        </p>
        <Progress
          aria-hidden
          value={(done / total) * 100}
          className="mt-2 h-2.5 bg-white/15"
          indicator="bg-amber-400"
        />
      </div>
      {step && group ? (
        <>
          <Monny className="mx-auto mt-5 h-40 w-44 sm:h-48 sm:w-52" />
          <h2 className="mt-4 text-balance text-center text-2xl font-extrabold">
            {t(group)}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-balance text-center text-violet-100">
            {t(`${group}_text`)}
            <Cost group={group} />
          </p>
          <p className="mx-auto mt-4 flex w-fit items-center gap-2 rounded-full bg-white/10 py-1.5 pl-1.5 pr-4 text-sm font-semibold">
            <Medal group={group} className="size-8" />
            {t('reward', { name: tAchievements(step) })}
          </p>
          <div className="mx-auto mt-5 grid max-w-md gap-2">
            <StepActions group={group} />
            {canSkip && (
              <Button
                variant="ghost"
                disabled={isPending}
                onClick={() =>
                  mutate(step, { onSuccess: () => toast(t('laterDone')) })
                }
                className="h-11 rounded-full text-white hover:bg-white/10 hover:text-white"
              >
                {t('later')}
              </Button>
            )}
          </div>
        </>
      ) : (
        <div className="text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={monnyArt().blaze} alt="" className="mx-auto mt-5 h-52" />
          <h2 className="mt-4 text-2xl font-extrabold">{t('finishedTitle')}</h2>
          <p className="mx-auto mt-2 max-w-md text-balance text-violet-100">
            {t('finishedText')}
          </p>
          <Button asChild className={`${main} mx-auto mt-5 flex max-w-md`}>
            <Link href="/conquistas">{t('seeAchievements')}</Link>
          </Button>
        </div>
      )}
    </section>
  )
}

function Cost({ group }: { group: StepGroup }) {
  const t = useTranslations('Trail')
  if (group === 'scans')
    return ` ${t('costFrom', { credits: featureCredits.scan })}`
  if (group === 'searches')
    return ` ${t('cost', { credits: featureCredits.savings })}`
  return null
}

function StepActions({ group }: { group: StepGroup }) {
  const t = useTranslations('Trail')
  if (group === 'records' || group === 'flows')
    return (
      <>
        <CreateTransactionDialog
          type="expanse"
          trigger={<Button className={main}>{t('addExpense')}</Button>}
        />
        <CreateTransactionDialog
          type="income"
          trigger={<Button className={other}>{t('addIncome')}</Button>}
        />
      </>
    )
  if (group === 'scans')
    return (
      <>
        <CreateTransactionDialog
          type="expanse"
          trigger={<Button className={main}>{t('photo')}</Button>}
        />
        <div className="dark">
          <ImportInvoiceButton />
        </div>
      </>
    )
  return (
    <Button asChild className={main}>
      <Link href={ACHIEVEMENT_PLACES[group]}>{t(`go_${group}`)}</Link>
    </Button>
  )
}
