'use client'

import React, { useState } from 'react'

import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Category } from '@prisma/client'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'

import MoneyInput from '@/components/money-input'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  CategoryBudgetSchema,
  CategoryBudgetSchemaType,
} from '@/schema/budgets'

import { CategoryBudgetRow, SaveCategoryBudget } from '../../_actions/budgets'

const ALERT_OPTIONS = [50, 60, 70, 75, 80, 85, 90, 95]

export default function BudgetDialog({
  budget,
  categories,
  currency,
  trigger,
}: {
  budget?: CategoryBudgetRow
  /** categorias de despesa que ainda não têm teto (mais a do teto editado) */
  categories: Pick<Category, 'id' | 'name' | 'icon'>[]
  currency: string
  trigger: React.ReactNode
}) {
  const [open, setOpen] = useState(false)
  const queryClient = useQueryClient()

  const defaults = (): CategoryBudgetSchemaType => ({
    categoryId: budget?.categoryId ?? '',
    amount: budget?.amount ?? (undefined as unknown as number),
    alertPercent: budget?.alertPercent ?? 80,
  })

  const form = useForm<CategoryBudgetSchemaType>({
    resolver: zodResolver(CategoryBudgetSchema),
    defaultValues: defaults(),
  })

  const mutation = useMutation({
    mutationFn: (values: CategoryBudgetSchemaType) =>
      SaveCategoryBudget(values),
    onSuccess: async () => {
      toast.success(budget ? 'Teto atualizado' : 'Teto de gasto ativado', {
        id: 'budget-dialog',
      })
      await queryClient.invalidateQueries({ queryKey: ['category-budgets'] })
      await queryClient.invalidateQueries({ queryKey: ['notifications'] })
      setOpen(false)
    },
    onError: () =>
      toast.error('Não foi possível salvar o teto', { id: 'budget-dialog' }),
  })

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        setOpen(value)
        if (value) form.reset(defaults())
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="w-[95vw] max-w-md">
        <DialogHeader>
          <DialogTitle>
            {budget ? 'Editar teto de gasto' : 'Novo teto de gasto'}
          </DialogTitle>
          <DialogDescription>
            Defina quanto quer gastar no máximo por mês nesta categoria. Você
            recebe um aviso quando o teto estiver perto e outro se ele for
            atingido.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            className="flex flex-col gap-4"
            onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
          >
            <FormField
              control={form.control}
              name="categoryId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Categoria</FormLabel>
                  <Select
                    value={field.value}
                    onValueChange={field.onChange}
                    disabled={!!budget}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Escolha uma categoria de despesa" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {categories.map((category) => (
                        <SelectItem key={category.id} value={category.id}>
                          {category.icon} {category.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {categories.length === 0 && (
                    <FormDescription>
                      Todas as suas categorias de despesa já têm teto.
                    </FormDescription>
                  )}
                  <FormMessage />
                </FormItem>
              )}
            />
            <MoneyInput
              form={form}
              name="amount"
              label="Teto mensal"
              placeholder="Ex.: R$ 1.300,00"
              currency={currency}
            />
            <FormField
              control={form.control}
              name="alertPercent"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Avisar quando chegar a</FormLabel>
                  <Select
                    value={String(field.value)}
                    onValueChange={(v) => field.onChange(Number(v))}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {ALERT_OPTIONS.map((percent) => (
                        <SelectItem key={percent} value={String(percent)}>
                          {percent}% do teto
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter className="gap-2">
              <DialogClose asChild>
                <Button type="button" variant="secondary">
                  Cancelar
                </Button>
              </DialogClose>
              <Button type="submit" disabled={mutation.isPending}>
                {mutation.isPending && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                {budget ? 'Salvar' : 'Ativar teto'}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
