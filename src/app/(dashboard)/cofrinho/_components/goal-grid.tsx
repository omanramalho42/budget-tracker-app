'use client'

import { Plus } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { Card, CardContent } from '@/components/ui/card'

import type { SavingsGoalWithSummary } from '../../_actions/savings'

import GoalCard from './goal-card'
import GoalDialog from './goal-dialog'

/** Os objetivos ativos, com o cartão para criar outro. */
export default function GoalGrid({
  goals,
  currency,
}: {
  goals: SavingsGoalWithSummary[]
  currency: string
}) {
  const t = useTranslations('SavingsPage')
  if (!goals.length)
    return (
      <Card>
        <CardContent className="flex h-48 flex-col items-center justify-center gap-2 text-center">
          <span className="text-4xl">🐷</span>
          <p>{t('youDontHaveAnySavingsGoals')}</p>
          <p className="text-sm text-muted-foreground">
            {t('howAboutStartingWithAnEmergency')}
          </p>
        </CardContent>
      </Card>
    )
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {goals.map((goal) => (
        <GoalCard key={goal.id} goal={goal} />
      ))}
      <GoalDialog
        currency={currency}
        trigger={
          <button
            type="button"
            className="flex min-h-72 flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-border/80 text-muted-foreground transition hover:border-primary hover:text-foreground"
          >
            <Plus className="size-10 rounded-full border p-2" />
            <span className="font-semibold">{t('newGoal')}</span>
          </button>
        }
      />
    </div>
  )
}
