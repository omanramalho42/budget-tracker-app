import Link from 'next/link'
import { getTranslations } from 'next-intl/server'

import { isSubscriber } from '@/lib/billing-access'
import { getDiagnosis } from '@/lib/diagnosis-progress'

import { MoneyWorld } from './money-world'
import { PendingDiagnosis } from './pending-diagnosis'

/** No painel: o progresso do diagnóstico ou o convite para importá-lo. */
export async function DiagnosisCard({
  userId,
  children,
}: {
  userId: string
  /** O que mostrar a quem ainda não fez o diagnóstico. */
  children?: React.ReactNode
}) {
  const [t, diagnosis] = await Promise.all([
    getTranslations('Diagnosis'),
    getDiagnosis(userId),
  ])
  if (!diagnosis)
    return (
      <PendingDiagnosis subscriber={await isSubscriber(userId)}>
        {children}
      </PendingDiagnosis>
    )
  const { answers, health, level, percent } = diagnosis
  return (
    <Link
      href="/diagnostico"
      className="flex items-center gap-4 rounded-3xl border bg-card p-3 transition-colors hover:border-violet-500/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-500 sm:gap-5"
    >
      <MoneyWorld
        answers={answers}
        health={health}
        label={t('worldPicture', { score: health })}
        className="w-28 shrink-0 rounded-2xl sm:w-40"
      />
      <span className="min-w-0">
        <b className="block text-lg leading-snug">{t(`level_${level}`)}</b>
        <span className="block text-sm text-muted-foreground">
          {t('cardText', { percent })}
        </span>
        <span className="mt-2 block text-sm font-semibold text-violet-700 dark:text-violet-300">
          {t('cardOpen')}
        </span>
      </span>
    </Link>
  )
}
