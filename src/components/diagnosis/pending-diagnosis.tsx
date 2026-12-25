'use client'

import { useEffect, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Loader2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'

import { ImportDiagnosis } from '@/app/(dashboard)/_actions/diagnosis'
import { Button } from '@/components/ui/button'
import { diagnose, type Answers } from '@/lib/diagnosis'
import { planChoicePath } from '@/lib/plan-choice'

import { MoneyWorld } from './money-world'
import { clearDraft, readFinished } from './saved-diagnosis'

/** Quiz respondido neste navegador que ainda não entrou na conta. */
export function PendingDiagnosis({
  subscriber,
  onPlansPage = false,
  children = null,
}: {
  subscriber: boolean
  /** Os planos já estão logo abaixo: o botão seria repetido. */
  onPlansPage?: boolean
  /** O que mostrar quando não há nada para importar. */
  children?: React.ReactNode
}) {
  const t = useTranslations('Diagnosis')
  const router = useRouter()
  const [answers, setAnswers] = useState<Answers | null>()
  const [importing, start] = useTransition()
  useEffect(() => setAnswers(readFinished()), [])

  // até ler o navegador, não dá para saber o que mostrar
  if (answers === undefined) return null
  if (!answers) return children

  const { score } = diagnose(answers)
  const save = () =>
    start(async () => {
      const outcome = await ImportDiagnosis(answers).catch(() => 'failed')
      if (outcome === 'done') {
        clearDraft()
        router.push('/diagnostico')
        router.refresh()
      } else
        toast.error(t(outcome === 'plan' ? 'importNeedsPlan' : 'importFailed'))
    })

  return (
    <section className="flex flex-col gap-5 rounded-3xl border border-violet-500/50 bg-violet-500/10 p-4 sm:flex-row sm:items-center sm:p-5">
      <MoneyWorld
        answers={answers}
        health={score}
        label={t('worldPicture', { score })}
        className="w-full shrink-0 sm:w-52"
      />
      <div className="min-w-0 flex-1">
        <h2 className="text-lg font-bold">{t('pendingTitle')}</h2>
        <p className="mt-1 text-sm">
          {t(subscriber ? 'pendingImport' : 'pendingPlan', { score })}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {subscriber ? (
            <Button
              onClick={save}
              disabled={importing}
              className="h-11 rounded-full bg-violet-600 px-6 text-white hover:bg-violet-700"
            >
              {importing && (
                <Loader2 aria-hidden className="mr-2 size-4 animate-spin" />
              )}
              {t('import')}
            </Button>
          ) : (
            !onPlansPage && (
              <Button
                asChild
                className="h-11 rounded-full bg-violet-600 px-6 text-white hover:bg-violet-700"
              >
                <Link href={planChoicePath({ plan: 'PREMIUM', months: 1 })}>
                  {t('seePlans')}
                </Link>
              </Button>
            )
          )}
          <Button
            variant="ghost"
            disabled={importing}
            className="h-11 rounded-full"
            onClick={() => {
              clearDraft()
              setAnswers(null)
            }}
          >
            {t('discard')}
          </Button>
        </div>
      </div>
    </section>
  )
}
