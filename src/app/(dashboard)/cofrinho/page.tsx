'use client'

import { useLocale, useTranslations } from 'next-intl'
import React, { Suspense, useState } from 'react'

import Link from 'next/link'

import { useQuery } from '@tanstack/react-query'
import { UserSettings } from '@prisma/client'

import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import SkeletonWrapper from '@/components/skeleton-wrapper'

import { GetFormatterForCurrency } from '@/lib/helpers'
import { cn } from '@/lib/utils'

import { GetSavingsGoals, SavingsGoalWithSummary } from '../_actions/savings'

import { BlockchainShortcut } from './_components/blockchain-shortcut'
import GoalCard from './_components/goal-card'
import GoalDialog from './_components/goal-dialog'
import GoalGrid from './_components/goal-grid'
import { WishList } from './_components/wish-list'
import { GoalJoinedNotice } from '@/components/social/goal-joined'
import { ReceivedInvites } from '@/components/social/received-invites'

import {
  ChevronDown,
  PiggyBank,
  Plus,
  PlusSquare,
  Lightbulb,
  ArrowRight,
  Target,
} from 'lucide-react'

export default function SavingsPage() {
  const t = useTranslations('SavingsPage')
  const locale = useLocale()
  const goalsQuery = useQuery({
    queryKey: ['savings-goals'],
    queryFn: () => GetSavingsGoals(),
  })
  const settingsQuery = useQuery<UserSettings>({
    queryKey: ['user-settings'],
    queryFn: () => fetch('/api/user-settings').then((res) => res.json()),
  })

  const currency = settingsQuery.data?.currency || 'BRL'

  const goals = goalsQuery.data ?? []
  const active = goals.filter((g) => !g.archived)
  const archived = goals.filter((g) => g.archived)
  const [showArchived, setShowArchived] = useState(false)

  // objetivos guardam a moeda de quando foram criados: somamos por moeda
  const totals = sumByCurrency(active, currency)
  // nos cofrinhos em conjunto, conta só a minha parte
  const shared = active.some((g) => g.people.length > 1)
  const totalSaved = totals.format((g) => g.mine)
  const totalTarget = totals.format((g) => g.targetAmount)
  const monthlyNeeded = totals.format(
    (g) => (g.monthlyNeeded ?? 0) / g.people.length,
  )
  const sameCurrency = active.every((g) => g.currency === currency)
  const savedRatio =
    sameCurrency && active.length
      ? active.reduce((s, g) => s + g.saved, 0) /
        Math.max(
          1,
          active.reduce((s, g) => s + g.targetAmount, 0),
        )
      : null
  const projection =
    sameCurrency && active.some((goal) => (goal.monthlyNeeded ?? 0) > 0)
      ? Array.from({ length: 4 }, (_, index) => {
          const date = new Date()
          date.setDate(1)
          date.setMonth(date.getMonth() + index)
          const amount = active.reduce(
            (sum, goal) =>
              sum +
              Math.min(
                goal.targetAmount,
                goal.saved + (goal.monthlyNeeded ?? 0) * index,
              ),
            0,
          )
          return { date, amount }
        })
      : []

  return (
    <main data-tour="page" className="min-w-0">
      <div className="border-b border-border/60 bg-card/30">
        <div className="mx-auto flex w-full max-w-screen-2xl flex-col gap-4 px-4 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div>
            <p className="flex items-center gap-2 text-2xl font-bold sm:text-3xl">
              <PiggyBank className="h-7 w-7 text-primary" />
              {t('savingsGoals')}
            </p>
            <p className="text-sm text-muted-foreground sm:text-base">
              {t('saveForEachGoalAndTrack')}
            </p>
          </div>
          <GoalDialog
            currency={currency}
            trigger={
              <Button
                data-tour="savings-create"
                className="w-full gap-2 sm:w-auto"
              >
                <PlusSquare className="h-4 w-4" />
                {t('newGoal')}
              </Button>
            }
          />
        </div>
      </div>

      <div className="mx-auto flex w-full max-w-screen-2xl flex-col gap-6 px-4 py-7 sm:px-6 lg:px-8">
        <ReceivedInvites kind="goal" />
        <Suspense>
          <GoalJoinedNotice />
        </Suspense>
        <div data-tour="savings-summary" className="grid gap-3 sm:grid-cols-3">
          <SummaryCard
            title={t('totalSaved')}
            value={totalSaved}
            hint={
              !active.length
                ? t('createYourFirstGoal')
                : shared
                  ? t('onlyYourPart')
                  : savedRatio !== null
                    ? t('savedShare', {
                        savedRatio: Math.round(savedRatio * 100),
                        totalTarget,
                      })
                    : t('totalTarget', { totalTarget })
            }
            icon={
              <PiggyBank className="h-10 w-10 rounded-lg bg-primary/10 p-2 text-primary" />
            }
          />
          <SummaryCard
            title={t('activeGoals')}
            value={String(active.length)}
            hint={t('completedCount', {
              count: active.filter((g) => g.isCompleted).length,
            })}
            icon={
              <Target className="h-10 w-10 rounded-lg bg-primary/10 p-2 text-primary" />
            }
          />
          <SummaryCard
            title={t('savePerMonth')}
            value={monthlyNeeded}
            hint={t('toMeetEveryDeadline')}
            icon={
              <Plus className="h-10 w-10 rounded-lg bg-emerald-400/10 p-2 text-emerald-500" />
            }
          />
        </div>

        <Link
          href="/assistente"
          className="flex min-h-20 flex-wrap items-center gap-4 rounded-2xl border border-orange-500/25 bg-gradient-to-r from-orange-500/15 via-orange-500/5 to-violet-500/10 p-5 text-sm transition-colors hover:border-orange-500/50"
        >
          <Lightbulb className="h-6 w-6 shrink-0 text-orange-500" />
          <span>
            {t('notSureWhereTheMoneyCan')}{' '}
            <strong>{t('savingsAssistant')}</strong>{' '}
            {t('showsWhereYouCanCutSpending')}
          </span>
          <span className="inline-flex items-center gap-1 font-semibold text-orange-400">
            {t('savingsAssistant')} <ArrowRight className="size-4" />
          </span>
        </Link>

        <BlockchainShortcut />

        <div data-tour="savings-goals">
          <SkeletonWrapper isLoading={goalsQuery.isLoading}>
            <GoalGrid goals={active} currency={currency} />
          </SkeletonWrapper>
        </div>

        <WishList />

        {projection.length > 0 && (
          <section
            className="rounded-2xl border border-border/70 bg-card/80 p-5"
            aria-label={t('projection')}
          >
            <h2 className="mb-5 text-lg font-semibold">{t('projection')}</h2>
            <div className="grid gap-4 sm:grid-cols-4">
              {projection.map(({ date, amount }) => (
                <div
                  key={date.toISOString()}
                  className="rounded-xl border bg-background/60 p-4"
                >
                  <p className="text-sm text-muted-foreground">
                    {date.toLocaleDateString(locale, {
                      month: 'short',
                      year: 'numeric',
                    })}
                  </p>
                  <p className="mt-1 font-semibold tabular-nums">
                    {GetFormatterForCurrency(currency).format(amount)}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {archived.length > 0 && (
          <div className="space-y-3">
            <Button
              variant="ghost"
              className="gap-2 text-muted-foreground"
              onClick={() => setShowArchived((v) => !v)}
            >
              <ChevronDown
                className={cn(
                  'h-4 w-4 transition',
                  showArchived && 'rotate-180',
                )}
              />
              {t('archivedCount', { count: archived.length })}
            </Button>
            {showArchived && (
              <div className="grid gap-4 opacity-80 md:grid-cols-2 xl:grid-cols-3">
                {archived.map((goal) => (
                  <GoalCard key={goal.id} goal={goal} />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  )
}

function sumByCurrency(goals: SavingsGoalWithSummary[], fallback: string) {
  return {
    format(pick: (goal: SavingsGoalWithSummary) => number) {
      const sums = new Map<string, number>()
      for (const goal of goals) {
        sums.set(goal.currency, (sums.get(goal.currency) ?? 0) + pick(goal))
      }
      if (!sums.size) return GetFormatterForCurrency(fallback).format(0)
      return Array.from(sums.entries())
        .map(([code, value]) => GetFormatterForCurrency(code).format(value))
        .join(' + ')
    },
  }
}

function SummaryCard({
  title,
  value,
  hint,
  icon,
}: {
  title: string
  value: string
  hint: string
  icon: React.ReactNode
}) {
  return (
    <Card className="flex min-h-28 w-full items-center gap-4 rounded-2xl border-border/70 bg-card/80 p-5 shadow-sm">
      <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-primary/10">
        {icon}
      </span>
      <div className="min-w-0">
        <p className="text-sm text-muted-foreground">{title}</p>
        <p className="truncate text-xl font-bold sm:text-2xl">{value}</p>
        <p className="truncate text-xs text-muted-foreground">{hint}</p>
      </div>
    </Card>
  )
}
