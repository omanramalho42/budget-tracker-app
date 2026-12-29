'use client'

import { useLocale, useTranslations } from 'next-intl'
import React, { useState } from 'react'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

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
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

import { GetFormatterForCurrency } from '@/lib/helpers'
import { cn } from '@/lib/utils'

import {
  DeleteSavingsGoal,
  DeleteSavingsMovement,
  SavingsGoalWithSummary,
  SetGoalDeadline,
  SetSavingsGoalArchived,
} from '../../_actions/savings'

import GoalDialog from './goal-dialog'
import { GoalPlan } from './goal-plan'
import { InstallmentPlanner } from './installment-planner'
import { GoalPeople } from './goal-people'
import MovementDialog from './movement-dialog'

import {
  Archive,
  ArchiveRestore,
  ChevronDown,
  Minus,
  MoreVertical,
  Pencil,
  Plus,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react'

export default function GoalCard({ goal }: { goal: SavingsGoalWithSummary }) {
  const t = useTranslations('SavingsPage')
  const locale = useLocale()
  const queryClient = useQueryClient()
  const formatter = GetFormatterForCurrency(goal.currency)
  const [showHistory, setShowHistory] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [editing, setEditing] = useState(false)

  const shared = goal.people.length > 1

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
          {/* em conjunto, só o dono edita, arquiva e exclui */}
          {goal.isOwner && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={t('goalOptions')}
                >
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
          )}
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
            {shared &&
              !goal.isOverdue &&
              ` ${t('perPerson', {
                amount: formatter.format(
                  (goal.monthlyNeeded ?? 0) / goal.people.length,
                ),
              })}`}
          </p>
        )}

        {goal.isOwner && !goal.archived && !goal.isCompleted && (
          <InstallmentPlanner
            remaining={goal.remaining}
            currency={goal.currency}
            months={goal.monthsLeft}
            onApply={async (day) => {
              await SetGoalDeadline({ id: goal.id, day })
              await refresh()
            }}
          />
        )}
        <GoalPlan goal={goal} />

        <GoalPeople goal={goal} />

        {(goal.cdiPercent !== null || goal.yield.pending > 0) && (
          <YieldBox goal={goal} />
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
                  disabled={goal.mine <= 0}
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
              <ul className="mt-2 max-h-64 space-y-1 overflow-y-auto text-sm">
                {goal.deposits.map((d) => (
                  <li
                    key={d.id}
                    className="flex items-center justify-between gap-2"
                  >
                    <span className="min-w-0 truncate text-muted-foreground">
                      {new Date(d.date).toLocaleDateString(locale, {
                        dateStyle: 'short',
                      })}
                      {shared || !d.isMine ? ` · ${d.authorName}` : ''}
                      {d.isYield ? ` · ${t('yieldEntry')}` : ''}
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
                      {/* cada um desfaz só o que lançou */}
                      <Button
                        variant="ghost"
                        size="icon"
                        className={cn('h-6 w-6', !d.isMine && 'invisible')}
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
              {t(shared ? 'deleteShared' : 'theGoalAndAllItsMovements')}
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

/** Quanto o objetivo teria rendido, até a pessoa conferir com o banco. */
function YieldBox({ goal }: { goal: SavingsGoalWithSummary }) {
  const t = useTranslations('SavingsPage')
  const locale = useLocale()
  const formatter = GetFormatterForCurrency(goal.currency)
  const { pending, perDay, registered, annualRate } = goal.yield
  // sem a taxa não há estimativa, mas o valor do banco pode ser registrado
  const canRegister = pending > 0 || (annualRate === null && goal.saved > 0)

  return (
    <div className="space-y-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-3 text-sm">
      <div className="flex items-start justify-between gap-2">
        <span className="flex items-center gap-1.5 text-muted-foreground">
          <TrendingUp
            aria-hidden
            className="size-4 shrink-0 text-emerald-500"
          />
          {goal.cdiPercent !== null
            ? t('yieldRate', {
                percent: goal.cdiPercent.toLocaleString(locale),
              })
            : t('yieldStopped')}
        </span>
        <span className="font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
          +{formatter.format(pending)}
        </span>
      </div>
      <p className="text-xs text-muted-foreground">
        {goal.cdiPercent === null
          ? null
          : annualRate === null
            ? t('yieldUnavailable')
            : perDay >= 0.01
              ? t('yieldPerDay', {
                  amount: formatter.format(perDay),
                  rate: annualRate.toLocaleString(locale),
                })
              : t('yieldAnnualRate', {
                  rate: annualRate.toLocaleString(locale),
                })}{' '}
        {t('yieldNote')}
        {registered > 0 &&
          ` ${t('yieldRegistered', { amount: formatter.format(registered) })}`}
      </p>
      {canRegister && !goal.archived && (
        <MovementDialog
          goal={goal}
          kind="yield"
          trigger={
            <Button variant="outline" size="sm" className="w-full">
              {t('yieldRegister')}
            </Button>
          }
        />
      )}
    </div>
  )
}
