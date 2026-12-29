'use client'

import { useTranslations } from 'next-intl'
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
import { GetFormatterForCurrency } from '@/lib/helpers'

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

const CDI_PRESETS = [null, 100, 110, 120] as const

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
  const t = useTranslations('GoalDialog')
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
    cdiPercent: goal?.cdiPercent ?? null,
  })

  const form = useForm<SavingsGoalSchemaType>({
    resolver: zodResolver(SavingsGoalSchema),
    defaultValues: defaults(),
  })
  const [previewName, previewIcon, previewColor, previewAmount, previewDate] =
    form.watch(['name', 'icon', 'color', 'targetAmount', 'targetDate'])
  const formatter = GetFormatterForCurrency(currency)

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
        isEdit ? t('goalUpdated') : t('goalCreated', { name: data.name }),
        { id: 'goal-dialog' },
      )
      await queryClient.invalidateQueries({ queryKey: ['savings-goals'] })
      await queryClient.invalidateQueries({ queryKey: ['assistant'] })
      setOpen(false)
      if (!isEdit) form.reset(defaults())
    },
    onError: () => toast.error(t('couldntSaveTheGoal'), { id: 'goal-dialog' }),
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
      <DialogContent className="flex max-h-[min(92dvh,900px)] w-[calc(100vw-1rem)] max-w-2xl flex-col gap-0 overflow-hidden rounded-2xl border-border/80 bg-card p-0 shadow-2xl">
        <DialogHeader className="shrink-0 border-b px-6 py-5 text-left">
          <DialogTitle>{isEdit ? t('editGoal') : t('newGoal')}</DialogTitle>
          <DialogDescription>{t('setWhatYoureSavingForAnd')}</DialogDescription>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
          <Form {...form}>
            <form
              id="goal-form"
              className="space-y-5"
              onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
            >
              <div className="flex items-center justify-between gap-4 rounded-2xl border bg-muted/50 p-4">
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className="flex size-12 shrink-0 items-center justify-center rounded-xl text-2xl"
                    style={{ backgroundColor: `${previewColor}33` }}
                  >
                    {previewIcon}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-semibold">
                      {previewName || t('newGoal')}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {t('target')}:{' '}
                      {formatter.format(Number(previewAmount) || 0)}
                      {previewDate
                        ? ` · ${format(previewDate, 'dd/MM/yyyy')}`
                        : ''}
                    </p>
                  </div>
                </div>
              </div>
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('goal')}</FormLabel>
                    <FormControl>
                      <Input placeholder={t('eGVacationTrip')} {...field} />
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
                    <FormLabel>{t('icon')}</FormLabel>
                    <div className="flex flex-wrap gap-2">
                      {GOAL_ICONS.map((icon) => (
                        <button
                          key={icon}
                          type="button"
                          aria-label={t('iconOption', { icon })}
                          aria-pressed={field.value === icon}
                          onClick={() => field.onChange(icon)}
                          className={cn(
                            'flex h-11 w-11 items-center justify-center rounded-xl border text-xl transition',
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
                    <FormLabel>{t('color')}</FormLabel>
                    <div className="flex flex-wrap gap-2">
                      {GOAL_COLORS.map((color) => (
                        <button
                          key={color}
                          type="button"
                          aria-label={t('colorOption', { color })}
                          aria-pressed={field.value === color}
                          onClick={() => field.onChange(color)}
                          className={cn(
                            'flex h-9 w-9 items-center justify-center rounded-full border-2 text-white transition',
                            field.value === color
                              ? 'border-foreground'
                              : 'border-transparent',
                          )}
                          style={{ backgroundColor: color }}
                        >
                          {field.value === color ? '✓' : ''}
                        </button>
                      ))}
                    </div>
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <MoneyInput
                  form={form}
                  name="targetAmount"
                  label={t('target')}
                  placeholder={t('howMuchYouWantToSave')}
                  currency={currency}
                />

                <FormField
                  control={form.control}
                  name="targetDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('deadlineOptional')}</FormLabel>
                      <FormControl>
                        <Input
                          type="date"
                          // na edição, um prazo já vencido continua válido
                          min={
                            isEdit
                              ? undefined
                              : format(new Date(), 'yyyy-MM-dd')
                          }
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
                        {t('withADeadlineWeWorkOut')}
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              {currency === 'BRL' && (
                <FormField
                  control={form.control}
                  name="cdiPercent"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('cdiPercent')}</FormLabel>
                      <div className="flex flex-wrap items-center gap-2">
                        {CDI_PRESETS.map((preset) => (
                          <Button
                            key={preset ?? 'none'}
                            type="button"
                            size="sm"
                            variant={
                              (field.value ?? null) === preset
                                ? 'default'
                                : 'outline'
                            }
                            aria-pressed={(field.value ?? null) === preset}
                            onClick={() => field.onChange(preset)}
                          >
                            {preset === null ? t('cdiNone') : `${preset}%`}
                          </Button>
                        ))}
                        <FormControl>
                          <Input
                            type="number"
                            inputMode="decimal"
                            min={1}
                            max={300}
                            step="any"
                            className="h-9 w-28"
                            placeholder={t('cdiOther')}
                            value={field.value ?? ''}
                            onChange={(e) =>
                              field.onChange(
                                e.target.value === ''
                                  ? null
                                  : Number(e.target.value),
                              )
                            }
                          />
                        </FormControl>
                      </div>
                      <FormDescription>{t('cdiHint')}</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
            </form>
          </Form>
        </div>
        <DialogFooter className="shrink-0 border-t bg-card px-6 py-4">
          <DialogClose asChild>
            <Button type="button" variant="secondary">
              {t('cancel')}
            </Button>
          </DialogClose>
          <Button
            type="submit"
            form="goal-form"
            disabled={mutation.isPending}
            className="bg-orange-500 text-white hover:bg-orange-600"
          >
            {mutation.isPending && (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            )}
            {isEdit ? t('save') : t('createGoal')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
