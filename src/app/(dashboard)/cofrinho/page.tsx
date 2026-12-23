'use client'

import React, { useState } from 'react'

import Link from 'next/link'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { UserSettings } from '@prisma/client'
import { toast } from 'sonner'
import { format } from 'date-fns'
import { ptBR } from 'date-fns/locale'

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
  Bot,
  ChevronDown,
  Minus,
  MoreVertical,
  Pencil,
  PiggyBank,
  Plus,
  PlusSquare,
  Target,
  Trash2,
  X,
} from 'lucide-react'

export default function SavingsPage() {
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

  return (
    <>
      <div className="border-b bg-card/60">
        <div className="mx-4 flex flex-col gap-4 py-6 sm:mx-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="flex items-center gap-2 text-2xl font-bold sm:text-3xl">
          <PiggyBank className="h-7 w-7 text-violet-400" />
              Cofrinho
            </p>
            <p className="text-sm text-muted-foreground sm:text-base">
              Junte dinheiro para cada objetivo e acompanhe quanto falta
            </p>
          </div>
          <GoalDialog
            currency={currency}
            trigger={
              <Button className="w-full gap-2 sm:w-auto">
                <PlusSquare className="h-4 w-4" />
                Novo objetivo
              </Button>
            }
          />
        </div>
      </div>

      <div className="mx-auto flex w-full max-w-screen-2xl flex-col gap-4 p-4 sm:px-8">
        <div className="grid gap-3 sm:grid-cols-3">
          <SummaryCard
            title="Total guardado"
            value={totalSaved}
            hint={
              !active.length
                ? 'Crie seu primeiro objetivo'
                : savedRatio !== null
                  ? `${Math.round(savedRatio * 100)}% de ${totalTarget}`
                  : `Meta total: ${totalTarget}`
            }
            icon={
              <PiggyBank className="h-10 w-10 rounded-lg bg-pink-400/10 p-2 text-pink-500" />
            }
          />
          <SummaryCard
            title="Objetivos ativos"
            value={String(active.length)}
            hint={`${active.filter((g) => g.isCompleted).length} concluído(s)`}
            icon={
              <Target className="h-10 w-10 rounded-lg bg-violet-400/10 p-2 text-violet-500" />
            }
          />
          <SummaryCard
            title="Guardar por mês"
            value={monthlyNeeded}
            hint="Para cumprir todos os prazos"
            icon={
              <Plus className="h-10 w-10 rounded-lg bg-emerald-400/10 p-2 text-emerald-500" />
            }
          />
        </div>

        <Link
          href="/assistente"
          className="flex items-center gap-3 rounded-lg border border-violet-500/30 bg-violet-500/5 p-3 text-sm hover:bg-violet-500/10"
        >
          <Bot className="h-5 w-5 shrink-0 text-violet-500" />
          <span>
            Não sabe de onde tirar o dinheiro? O{' '}
            <strong>assistente de economia</strong> mostra onde dá para cortar
            gastos e quanto guardar em cada objetivo.
          </span>
        </Link>

        <SkeletonWrapper isLoading={goalsQuery.isLoading}>
          {active.length === 0 ? (
            <Card>
              <CardContent className="flex h-48 flex-col items-center justify-center gap-2 text-center">
                <span className="text-4xl">🐷</span>
                <p>Você ainda não tem objetivos no cofrinho</p>
                <p className="text-sm text-muted-foreground">
                  Que tal começar por uma reserva de emergência?
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {active.map((goal) => (
                <GoalCard key={goal.id} goal={goal} />
              ))}
            </div>
          )}
        </SkeletonWrapper>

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
              Arquivados ({archived.length})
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
    </>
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
    <Card className="flex h-24 w-full items-center gap-3 p-4">
      {icon}
      <div className="min-w-0">
        <p className="text-sm text-muted-foreground">{title}</p>
        <p className="truncate text-xl font-bold sm:text-2xl">{value}</p>
        <p className="truncate text-xs text-muted-foreground">{hint}</p>
      </div>
    </Card>
  )
}

function GoalCard({ goal }: { goal: SavingsGoalWithSummary }) {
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
      toast.success(goal.archived ? 'Objetivo reativado' : 'Objetivo arquivado')
      await refresh()
    },
    onError: () => toast.error('Aconteceu algo de errado'),
  })

  const remove = useMutation({
    mutationFn: () => DeleteSavingsGoal({ id: goal.id }),
    onSuccess: async () => {
      toast.success('Objetivo excluído')
      await refresh()
    },
    onError: () => toast.error('Não foi possível excluir o objetivo'),
  })

  const removeMovement = useMutation({
    mutationFn: (id: string) => DeleteSavingsMovement({ id }),
    onSuccess: async () => {
      toast.success('Movimentação desfeita')
      await refresh()
    },
    onError: () => toast.error('Não foi possível desfazer'),
  })

  return (
    <Card className="flex flex-col overflow-hidden">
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
                Meta de {formatter.format(goal.targetAmount)}
              </span>
            </span>
          </span>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Opções do objetivo"
              >
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => setEditing(true)}>
                <Pencil className="mr-2 h-4 w-4" /> Editar
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => archive.mutate()}>
                {goal.archived ? (
                  <>
                    <ArchiveRestore className="mr-2 h-4 w-4" /> Reativar
                  </>
                ) : (
                  <>
                    <Archive className="mr-2 h-4 w-4" /> Arquivar
                  </>
                )}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="text-rose-500 focus:text-rose-500"
                onSelect={() => setConfirmDelete(true)}
              >
                <Trash2 className="mr-2 h-4 w-4" /> Excluir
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
          <div className="h-3 w-full overflow-hidden rounded-full bg-muted">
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
                Meta alcançada 🎉
              </Badge>
            ) : (
              <span>Faltam {formatter.format(goal.remaining)}</span>
            )}
            {goal.targetDate && (
              <span>
                · até{' '}
                {format(new Date(goal.targetDate), "dd 'de' MMM 'de' yyyy", {
                  locale: ptBR,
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
              ? 'O prazo já passou. Edite o objetivo para definir uma nova data.'
              : `Guarde ${formatter.format(goal.monthlyNeeded ?? 0)} por mês para chegar lá em ${goal.monthsLeft} mês(es).`}
          </p>
        )}

        {!goal.archived && (
          <div className="mt-auto grid grid-cols-2 gap-2">
            <MovementDialog
              goal={goal}
              kind="deposit"
              trigger={
                <Button className="gap-1 bg-emerald-600 text-white hover:bg-emerald-700">
                  <Plus className="h-4 w-4" /> Guardar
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
                  <Minus className="h-4 w-4" /> Retirar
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
              Últimas movimentações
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
                      {format(new Date(d.date), 'dd/MM/yy')}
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
                        aria-label="Desfazer movimentação"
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
            <AlertDialogTitle>Excluir {goal.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              O objetivo e todas as movimentações dele serão apagados. Se quiser
              apenas tirá-lo da lista, use Arquivar.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-rose-600 text-white hover:bg-rose-700"
              onClick={() => remove.mutate()}
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  )
}
