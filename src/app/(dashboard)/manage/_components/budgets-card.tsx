'use client'

import React from 'react'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Category, UserSettings } from '@prisma/client'
import { Gauge, Pencil, PlusSquare, TrashIcon } from 'lucide-react'
import { toast } from 'sonner'

import SkeletonWrapper from '@/components/skeleton-wrapper'
import { Button } from '@/components/ui/button'
import { Card, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { Switch } from '@/components/ui/switch'
import { GetFormatterForCurrency } from '@/lib/helpers'
import { cn } from '@/lib/utils'

import {
  CategoryBudgetRow,
  DeleteCategoryBudget,
  GetCategoryBudgets,
  SetCategoryBudgetActive,
} from '../../_actions/budgets'

import BudgetDialog from './budget-dialog'

export default function BudgetsCard() {
  const queryClient = useQueryClient()
  const budgetsQuery = useQuery({
    queryKey: ['category-budgets'],
    queryFn: () => GetCategoryBudgets(),
  })
  const categoriesQuery = useQuery<Category[]>({
    queryKey: ['categories', 'expanse'],
    queryFn: () =>
      fetch('/api/categories?type=expanse').then((res) => res.json()),
  })
  const settingsQuery = useQuery<UserSettings>({
    queryKey: ['user-settings'],
    queryFn: () => fetch('/api/user-settings').then((res) => res.json()),
  })

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['category-budgets'] })
    queryClient.invalidateQueries({ queryKey: ['notifications'] })
  }

  const setActive = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) =>
      SetCategoryBudgetActive(id, active),
    onSuccess: (_, { active }) => {
      toast.success(active ? 'Teto ativado' : 'Teto pausado')
      refresh()
    },
    onError: () => toast.error('Aconteceu algo de errado'),
  })
  const remove = useMutation({
    mutationFn: (id: string) => DeleteCategoryBudget(id),
    onSuccess: () => {
      toast.success('Teto removido')
      refresh()
    },
    onError: () => toast.error('Aconteceu algo de errado'),
  })

  const currency = settingsQuery.data?.currency || 'BRL'
  const formatter = GetFormatterForCurrency(currency)
  const budgets = budgetsQuery.data ?? []
  const categories = Array.isArray(categoriesQuery.data)
    ? categoriesQuery.data
    : []
  const withBudget = new Set(budgets.map((b) => b.categoryId))
  const free = categories.filter((c) => !withBudget.has(c.id))

  return (
    <SkeletonWrapper
      isLoading={budgetsQuery.isLoading && !budgetsQuery.data}
      fullWidth={false}
    >
      <Card id="tetos" className="scroll-mt-4">
        <CardHeader>
          <CardTitle className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <Gauge className="h-12 w-12 items-center rounded-lg bg-violet-400/10 p-2 text-violet-500" />
              <div>
                Tetos de gasto
                <div className="text-sm font-normal text-muted-foreground">
                  Limite mensal por categoria, com aviso antes de estourar
                </div>
              </div>
            </div>
            <BudgetDialog
              categories={free}
              currency={currency}
              trigger={
                <Button className="w-full gap-2 text-sm sm:w-auto">
                  <PlusSquare className="h-4 w-4" />
                  Novo teto
                </Button>
              }
            />
          </CardTitle>
        </CardHeader>
        <Separator />
        {budgets.length === 0 ? (
          <div className="flex h-40 w-full flex-col items-center justify-center px-4 text-center">
            <p>Nenhum teto de gasto ainda</p>
            <p className="text-sm text-muted-foreground">
              Exemplo: no máximo {formatter.format(1300)} por mês em gasolina
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 p-4 md:grid-cols-2 xl:grid-cols-3">
            {budgets.map((budget) => (
              <BudgetItem
                key={budget.id}
                budget={budget}
                format={formatter.format}
                currency={currency}
                categories={[
                  {
                    id: budget.categoryId,
                    name: budget.categoryName,
                    icon: budget.categoryIcon,
                  },
                ]}
                busy={setActive.isPending || remove.isPending}
                onToggle={(active) =>
                  setActive.mutate({ id: budget.id, active })
                }
                onDelete={() => remove.mutate(budget.id)}
              />
            ))}
          </div>
        )}
      </Card>
    </SkeletonWrapper>
  )
}

function BudgetItem({
  budget,
  format,
  currency,
  categories,
  busy,
  onToggle,
  onDelete,
}: {
  budget: CategoryBudgetRow
  format: (value: number) => string
  currency: string
  categories: { id: string; name: string; icon: string }[]
  busy: boolean
  onToggle: (active: boolean) => void
  onDelete: () => void
}) {
  const ratio = budget.amount > 0 ? budget.spent / budget.amount : 0
  const percent = Math.round(ratio * 100)
  const level =
    ratio >= 1 ? 'exceeded' : percent >= budget.alertPercent ? 'warning' : 'ok'
  const bar = {
    ok: 'bg-emerald-500',
    warning: 'bg-amber-500',
    exceeded: 'bg-rose-500',
  }[level]

  return (
    <div
      className={cn(
        'flex flex-col gap-3 rounded-md border p-4',
        !budget.active && 'opacity-60',
      )}
    >
      <div className="flex items-center gap-2">
        <span className="text-2xl">{budget.categoryIcon}</span>
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="truncate font-medium">{budget.categoryName}</span>
          <span className="text-xs text-muted-foreground">
            {budget.active
              ? `Aviso em ${budget.alertPercent}% do teto`
              : 'Pausado: sem avisos'}
          </span>
        </div>
        <Switch
          checked={budget.active}
          disabled={busy}
          onCheckedChange={onToggle}
          aria-label={budget.active ? 'Pausar teto' : 'Ativar teto'}
        />
      </div>

      <div className="flex flex-col gap-1">
        <div className="flex items-baseline justify-between text-sm">
          <span>
            <strong>{format(budget.spent)}</strong>{' '}
            <span className="text-muted-foreground">
              de {format(budget.amount)}
            </span>
          </span>
          <span
            className={cn(
              'text-xs font-semibold',
              level === 'exceeded' && 'text-rose-500',
              level === 'warning' && 'text-amber-500',
            )}
          >
            {percent}%
          </span>
        </div>
        <div className="relative h-2 overflow-hidden rounded-full bg-muted">
          <div
            className={cn('h-full rounded-full transition-all', bar)}
            style={{ width: `${Math.min(100, percent)}%` }}
          />
          <div
            className="absolute top-0 h-full w-px bg-foreground/50"
            style={{ left: `${budget.alertPercent}%` }}
            title={`Aviso em ${budget.alertPercent}%`}
          />
        </div>
        <span className="text-xs text-muted-foreground">
          {ratio >= 1
            ? `Passou ${format(budget.spent - budget.amount)} do teto este mês`
            : `Restam ${format(budget.amount - budget.spent)} este mês`}
        </span>
      </div>

      <div className="flex justify-end gap-1">
        <BudgetDialog
          budget={budget}
          categories={categories}
          currency={currency}
          trigger={
            <Button
              variant="ghost"
              size="sm"
              className="gap-1 text-muted-foreground"
            >
              <Pencil className="h-4 w-4" />
              Editar
            </Button>
          }
        />
        <Button
          variant="ghost"
          size="sm"
          className="gap-1 text-muted-foreground hover:bg-rose-500/20 hover:text-rose-500"
          disabled={busy}
          onClick={onDelete}
        >
          <TrashIcon className="h-4 w-4" />
          Remover
        </Button>
      </div>
    </div>
  )
}
