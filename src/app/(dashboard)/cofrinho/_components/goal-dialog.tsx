'use client'

import React, { useEffect, useState } from 'react'

import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { format } from 'date-fns'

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
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import MoneyInput from '@/components/money-input'

import { cn } from '@/lib/utils'
import {
  GOAL_COLORS,
  SavingsGoalSchema,
  SavingsGoalSchemaType,
} from '@/schema/savings'

import {
  CreateSavingsGoal,
  SavingsGoalWithSummary,
  UpdateSavingsGoal,
} from '../../_actions/savings'

import { Loader2 } from 'lucide-react'

const GOAL_ICONS = [
  '🐷',
  '🛟',
  '✈️',
  '🏖️',
  '🚗',
  '🏠',
  '🎓',
  '💍',
  '💻',
  '📱',
  '🎁',
  '🩺',
]

export default function GoalDialog({
  goal,
  currency,
  trigger,
  open: controlledOpen,
  onOpenChange,
}: {
  goal?: SavingsGoalWithSummary
  currency: string
  trigger?: React.ReactNode
  // controlado de fora (ex.: aberto pelo menu do cartão)
  open?: boolean
  onOpenChange?: (open: boolean) => void
}) {
  const [internalOpen, setInternalOpen] = useState(false)
  const open = controlledOpen ?? internalOpen
  const setOpen = (value: boolean) => {
    setInternalOpen(value)
    onOpenChange?.(value)
  }
  const queryClient = useQueryClient()
  const isEdit = !!goal

  const defaults = (): SavingsGoalSchemaType => ({
    name: goal?.name ?? '',
    icon: goal?.icon ?? '🐷',
    color: goal?.color ?? GOAL_COLORS[0],
    targetAmount: goal?.targetAmount ?? (undefined as unknown as number),
    targetDate: goal?.targetDate ? new Date(goal.targetDate) : null,
  })

  const form = useForm<SavingsGoalSchemaType>({
    resolver: zodResolver(SavingsGoalSchema),
    defaultValues: defaults(),
  })

  // ao abrir pelo modo controlado, recarrega os valores do objetivo
  useEffect(() => {
    if (controlledOpen) form.reset(defaults())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [controlledOpen])

  const mutation = useMutation({
    mutationFn: (values: SavingsGoalSchemaType) =>
      goal
        ? UpdateSavingsGoal({ ...values, id: goal.id })
        : CreateSavingsGoal(values),
    onSuccess: async (data) => {
      toast.success(
        isEdit ? 'Objetivo atualizado' : `Objetivo ${data.name} criado 🐷`,
        { id: 'goal-dialog' },
      )
      await queryClient.invalidateQueries({ queryKey: ['savings-goals'] })
      await queryClient.invalidateQueries({ queryKey: ['assistant'] })
      setOpen(false)
      if (!isEdit) form.reset(defaults())
    },
    onError: () =>
      toast.error('Não foi possível salvar o objetivo', { id: 'goal-dialog' }),
  })

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        setOpen(value)
        if (value) form.reset(defaults())
      }}
    >
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent className="max-h-[90vh] w-[95vw] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {isEdit ? 'Editar objetivo' : 'Novo objetivo'}
          </DialogTitle>
          <DialogDescription>
            Defina para que você está juntando dinheiro e quanto quer guardar
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            className="space-y-5"
            onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
          >
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Objetivo</FormLabel>
                  <FormControl>
                    <Input placeholder="Ex.: Viagem de férias" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="icon"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Ícone</FormLabel>
                  <div className="flex flex-wrap gap-2">
                    {GOAL_ICONS.map((icon) => (
                      <button
                        key={icon}
                        type="button"
                        aria-label={`Ícone ${icon}`}
                        aria-pressed={field.value === icon}
                        onClick={() => field.onChange(icon)}
                        className={cn(
                          'flex h-10 w-10 items-center justify-center rounded-lg border text-xl transition',
                          field.value === icon
                            ? 'border-primary bg-primary/10'
                            : 'hover:bg-muted',
                        )}
                      >
                        {icon}
                      </button>
                    ))}
                  </div>
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="color"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Cor</FormLabel>
                  <div className="flex flex-wrap gap-2">
                    {GOAL_COLORS.map((color) => (
                      <button
                        key={color}
                        type="button"
                        aria-label={`Cor ${color}`}
                        aria-pressed={field.value === color}
                        onClick={() => field.onChange(color)}
                        className={cn(
                          'h-8 w-8 rounded-full border-2 transition',
                          field.value === color
                            ? 'border-foreground'
                            : 'border-transparent',
                        )}
                        style={{ backgroundColor: color }}
                      />
                    ))}
                  </div>
                </FormItem>
              )}
            />

            <MoneyInput
              form={form}
              name="targetAmount"
              label="Meta"
              placeholder="Quanto você quer juntar"
              currency={currency}
            />

            <FormField
              control={form.control}
              name="targetDate"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Prazo (opcional)</FormLabel>
                  <FormControl>
                    <Input
                      type="date"
                      min={format(new Date(), 'yyyy-MM-dd')}
                      value={
                        field.value ? format(field.value, 'yyyy-MM-dd') : ''
                      }
                      onChange={(e) => {
                        const value = e.target.value
                        // meio-dia evita que o fuso mude o dia escolhido
                        field.onChange(
                          value ? new Date(`${value}T12:00:00`) : null,
                        )
                      }}
                    />
                  </FormControl>
                  <FormDescription>
                    Com prazo, o cofrinho calcula quanto guardar por mês
                  </FormDescription>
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
                {isEdit ? 'Salvar' : 'Criar objetivo'}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
