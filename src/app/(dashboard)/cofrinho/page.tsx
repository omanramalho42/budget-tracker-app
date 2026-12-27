'use client'

import { useLocale, useTranslations } from 'next-intl'
import React, { useState } from 'react'

import Link from 'next/link'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { UserSettings } from '@prisma/client'
import { toast } from 'sonner'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import SkeletonWrapper from '@/components/skeleton-wrapper'

import { GetFormatterForCurrency } from '@/lib/helpers'
import { cn } from '@/lib/utils'

import {
  DeleteSavingsGoal,
  DeleteSavingsMovement,
  GetSavingsGoals,
  SavingsGoalWithSummary,
  SetSavingsGoalArchived,
} from '../_actions/savings'

import GoalDialog from './_components/goal-dialog'
import MovementDialog from './_components/movement-dialog'

import {
  Archive,
  ArchiveRestore,
  ChevronDown,
  Minus,
  MoreVertical,
  Pencil,
  PiggyBank,
  Plus,
  PlusSquare,
  Lightbulb,
  ArrowRight,
  Target,
  Trash2,
  X,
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
  const totalSaved = totals.format((g) => g.saved)
  const totalTarget = totals.format((g) => g.targetAmount)
  const monthlyNeeded = totals.format((g) => g.monthlyNeeded ?? 0)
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
        <div data-tour="savings-summary" className="grid gap-3 sm:grid-cols-3">
          <SummaryCard
            title={t('totalSaved')}
            value={totalSaved}
            hint={
              !active.length
                ? t('createYourFirstGoal')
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

        <div data-tour="savings-goals">
          <SkeletonWrapper isLoading={goalsQuery.isLoading}>
            {active.length === 0 ? (
              <Card>
                <CardContent className="flex h-48 flex-col items-center justify-center gap-2 text-center">
                  <span className="text-4xl">🐷</span>
                  <p>{t('youDontHaveAnySavingsGoals')}</p>
                  <p className="text-sm text-muted-foreground">
                    {t('howAboutStartingWithAnEmergency')}
                  </p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {active.map((goal) => (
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
            )}
          </SkeletonWrapper>
        </div>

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

function GoalCard({ goal }: { goal: SavingsGoalWithSummary }) {
  const t = useTranslations('SavingsPage')
  const locale = useLocale()
  const queryClient = useQueryClient()
  const formatter = GetFormatterForCurrency(goal.currency)
  const [showHistory, setShowHistory] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [editing, setEditing] = useState(false)

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['savings-goals'] })
    await queryClient.invalidateQueries({ queryKey: ['assistant'] })
  }

  const archive = useMutation({
    mutationFn: () =>
      SetSavingsGoalArchived({ id: goal.id, archived: !goal.archived }),
    onSuccess: async () => {
      toast.success(goal.archived ? t('goalReactivated') : t('goalArchived'))
      await refresh()
    },
    onError: () => toast.error(t('somethingWentWrong')),
  })

  const remove = useMutation({
    mutationFn: () => DeleteSavingsGoal({ id: goal.id }),
    onSuccess: async () => {
      toast.success(t('goalDeleted'))
      await refresh()
    },
    onError: () => toast.error(t('couldntDeleteTheGoal')),
  })

  const removeMovement = useMutation({
    mutationFn: (id: string) => DeleteSavingsMovement({ id }),
    onSuccess: async () => {
      toast.success(t('movementUndone'))
      await refresh()
    },
    onError: () => toast.error(t('couldntUndoIt')),
  })

  return (
    <Card className="flex flex-col overflow-hidden rounded-2xl border-border/70 bg-card/80 shadow-sm">
      <div className="h-1.5" style={{ backgroundColor: goal.color }} />
      <CardHeader className="pb-3">
        <CardTitle className="flex items-start justify-between gap-2">
          <span className="flex min-w-0 items-center gap-2">
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-xl"
              style={{ backgroundColor: `${goal.color}22` }}
            >
              {goal.icon}
            </span>
            <span className="min-w-0">
              <span className="block truncate">{goal.name}</span>
              <span className="block text-xs font-normal text-muted-foreground">
                {t('targetOf', {
                  targetAmount: formatter.format(goal.targetAmount),
                })}
              </span>
            </span>
          </span>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label={t('goalOptions')}>
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => setEditing(true)}>
                <Pencil className="mr-2 h-4 w-4" /> {t('edit')}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => archive.mutate()}>
                {goal.archived ? (
                  <>
                    <ArchiveRestore className="mr-2 h-4 w-4" />{' '}
                    {t('reactivate')}
                  </>
                ) : (
                  <>
                    <Archive className="mr-2 h-4 w-4" /> {t('archive')}
                  </>
                )}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="text-rose-500 focus:text-rose-500"
                onSelect={() => setConfirmDelete(true)}
              >
                <Trash2 className="mr-2 h-4 w-4" /> {t('delete')}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </CardTitle>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col gap-4">
        <div className="space-y-2">
          <div className="flex items-end justify-between gap-2">
            <span className="text-2xl font-bold">
              {formatter.format(goal.saved)}
            </span>
            <span className="text-sm font-medium" style={{ color: goal.color }}>
              {Math.floor(goal.progress)}%
            </span>
          </div>
          <div
            className="h-3 w-full overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-valuenow={Math.round(goal.progress)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={goal.name}
          >
            <div
              className="h-full rounded-full transition-all"
              style={{
                width: `${goal.progress}%`,
                backgroundColor: goal.color,
              }}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            {goal.isCompleted ? (
              <Badge
                className="border-0 bg-emerald-500/15 text-emerald-500"
                variant="outline"
              >
                {t('targetReached')}
              </Badge>
            ) : (
              <span>
                {t('remainingLeft', {
                  remaining: formatter.format(goal.remaining),
                })}
              </span>
            )}
            {goal.targetDate && (
              <span>
                {t('by')}{' '}
                {new Date(goal.targetDate).toLocaleDateString(locale, {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                })}
              </span>
            )}
          </div>
        </div>

        {!goal.isCompleted && goal.targetDate && (
          <p
            className={cn(
              'rounded-md p-2 text-sm',
              goal.isOverdue ? 'bg-rose-500/10 text-rose-500' : 'bg-muted',
            )}
          >
            {goal.isOverdue
              ? t('theDeadlineHasPassedEditThe')
              : t('savePerMonthToReach', {
                  monthlyNeeded: formatter.format(goal.monthlyNeeded ?? 0),
                  monthsLeft: goal.monthsLeft ?? 0,
                })}
          </p>
        )}

        {!goal.archived && (
          <div className="mt-auto grid grid-cols-2 gap-2">
            <MovementDialog
              goal={goal}
              kind="deposit"
              trigger={
                <Button className="gap-1 bg-emerald-600 text-white hover:bg-emerald-700">
                  <Plus className="h-4 w-4" /> {t('save')}
                </Button>
              }
            />
            <MovementDialog
              goal={goal}
              kind="withdraw"
              trigger={
                <Button
                  variant="outline"
                  className="gap-1"
                  disabled={goal.saved <= 0}
                >
                  <Minus className="h-4 w-4" /> {t('withdraw')}
                </Button>
              }
            />
          </div>
        )}

        {goal.deposits.length > 0 && (
          <div className="border-t pt-2">
            <button
              type="button"
              className="flex w-full items-center justify-between text-sm text-muted-foreground hover:text-foreground"
              onClick={() => setShowHistory((v) => !v)}
            >
              {t('recentMovements')}
              <ChevronDown
                className={cn(
                  'h-4 w-4 transition',
                  showHistory && 'rotate-180',
                )}
              />
            </button>
            {showHistory && (
              <ul className="mt-2 space-y-1 text-sm">
                {goal.deposits.map((d) => (
                  <li
                    key={d.id}
                    className="flex items-center justify-between gap-2"
                  >
                    <span className="min-w-0 truncate text-muted-foreground">
                      {new Date(d.date).toLocaleDateString(locale, {
                        dateStyle: 'short',
                      })}
                      {d.note ? ` · ${d.note}` : ''}
                    </span>
                    <span className="flex shrink-0 items-center gap-1">
                      <span
                        className={
                          d.amount >= 0 ? 'text-emerald-500' : 'text-rose-500'
                        }
                      >
                        {d.amount >= 0 ? '+' : '−'}
                        {formatter.format(Math.abs(d.amount))}
                      </span>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6"
                        aria-label={t('undoMovement')}
                        disabled={removeMovement.isPending}
                        onClick={() => removeMovement.mutate(d.id)}
                      >
                        <X className="h-3 w-3" />
                      </Button>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </CardContent>

      <GoalDialog
        goal={goal}
        currency={goal.currency}
        open={editing}
        onOpenChange={setEditing}
      />

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t('deleteTitle', { name: goal.name })}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t('theGoalAndAllItsMovements')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('cancel')}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-rose-600 text-white hover:bg-rose-700"
              onClick={() => remove.mutate()}
            >
              {t('delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  )
}
