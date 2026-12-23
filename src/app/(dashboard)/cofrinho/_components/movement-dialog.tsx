'use client'

import { useTranslations } from 'next-intl'
import React, { useState } from 'react'

import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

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
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import MoneyInput from '@/components/money-input'

import { GetFormatterForCurrency } from '@/lib/helpers'
import {
  SavingsMovementSchema,
  SavingsMovementSchemaType,
} from '@/schema/savings'

import {
  AddSavingsMovement,
  SavingsGoalWithSummary,
} from '../../_actions/savings'

import { Loader2 } from 'lucide-react'

export default function MovementDialog({
  goal,
  kind,
  trigger,
}: {
  goal: SavingsGoalWithSummary
  kind: 'deposit' | 'withdraw'
  trigger: React.ReactNode
}) {
  const t = useTranslations('MovementDialog')
  const [open, setOpen] = useState(false)
  const queryClient = useQueryClient()
  const formatter = GetFormatterForCurrency(goal.currency)
  const isDeposit = kind === 'deposit'

  const form = useForm<SavingsMovementSchemaType>({
    resolver: zodResolver(
      SavingsMovementSchema.refine(
        (v) =>
          v.kind === 'deposit' ||
          Math.round(v.amount * 100) <= Math.round(goal.saved * 100),
        {
          path: ['amount'],
          message: t('onlySaved', { saved: formatter.format(goal.saved) }),
        },
      ),
    ),
    defaultValues: { goalId: goal.id, kind, note: '' },
  })

  const mutation = useMutation({
    mutationFn: (values: SavingsMovementSchemaType) =>
      AddSavingsMovement(values),
    onSuccess: async (_, values) => {
      const reached =
        isDeposit &&
        goal.saved + values.amount >= goal.targetAmount &&
        !goal.isCompleted
      toast.success(
        reached
          ? t('goalReached', { name: goal.name })
          : isDeposit
            ? t('amountSaved', { amount: formatter.format(values.amount), name: goal.name })
            : t('amountWithdrawn', { amount: formatter.format(values.amount), name: goal.name }),
        { id: 'movement-dialog' },
      )
      await queryClient.invalidateQueries({ queryKey: ['savings-goals'] })
      await queryClient.invalidateQueries({ queryKey: ['assistant'] })
      setOpen(false)
    },
    onError: () =>
      toast.error(t('couldntRecordTheMovement'), {
        id: 'movement-dialog',
      }),
  })

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        setOpen(value)
        if (value) {
          form.reset({
            goalId: goal.id,
            kind,
            note: '',
            // sugere o valor mensal necessário para cumprir o prazo
            amount:
              isDeposit && goal.monthlyNeeded
                ? goal.monthlyNeeded
                : (undefined as unknown as number),
          })
        }
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="w-[95vw] max-w-md">
        <DialogHeader>
          <DialogTitle>
            {isDeposit ? t('saveTo') : t('withdrawFrom')} {goal.icon} {goal.name}
          </DialogTitle>
          <DialogDescription>
            {isDeposit
              ? t('remainingToTarget', { remaining: formatter.format(goal.remaining) })
              : t('availableSaved', { saved: formatter.format(goal.saved) })}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            className="space-y-5"
            onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
          >
            <MoneyInput
              form={form}
              name="amount"
              label={t('amount')}
              placeholder="0,00"
              currency={goal.currency}
            />
            <FormField
              control={form.control}
              name="note"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('noteOptional')}</FormLabel>
                  <FormControl>
                    <Input
                      placeholder={
                        isDeposit ? t('eGDecemberLeftovers') : t('eGTickets')
                      }
                      maxLength={120}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter className="gap-2">
              <DialogClose asChild>
                <Button type="button" variant="secondary">
                  {t('cancel')}
                </Button>
              </DialogClose>
              <Button
                type="submit"
                disabled={mutation.isPending}
                className={
                  isDeposit
                    ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                    : 'bg-rose-600 text-white hover:bg-rose-700'
                }
              >
                {mutation.isPending && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                {isDeposit ? t('save') : t('withdraw')}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
