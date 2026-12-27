'use client'

import { useLocale, useTranslations } from 'next-intl'
import React, { useEffect, useState } from 'react'

import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import { UserSettings } from '@prisma/client'

import {
  CARD_COLORS,
  CreditCardSchema,
  CreditCardSchemaType,
} from '@/schema/account'

import { CreateCreditCard, UpdateCreditCard } from '../_actions/accounts'

import { GetAccountsResponseType } from '@/app/api/accounts/route'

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
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import MoneyInput from '@/components/money-input'
import { CreditCardVisual } from '@/components/credit-card-visual'

import { Currencies } from '@/lib/currencies'
import { GetFormatterForCurrency } from '@/lib/helpers'
import { isCardArt } from '@/lib/card-styles'
import { formatDayMonth, getNextInvoiceDates } from '@/lib/credit-card'
import { cn } from '@/lib/utils'

import { CalendarClock, Check, Loader2, PlusSquare } from 'lucide-react'

type CardAccount = GetAccountsResponseType[number]

interface CreditCardDialogProps {
  // com um cartão, o diálogo edita; sem, cadastra um novo
  card?: CardAccount
  trigger?: React.ReactNode
  onSuccessCallback?: () => void
}

const DAYS = Array.from({ length: 31 }, (_, i) => i + 1)

function defaultsFor(card?: CardAccount): Partial<CreditCardSchemaType> {
  return {
    name: card?.name ?? '',
    creditLimit: card?.creditLimit ?? undefined,
    closingDay: card?.closingDay ?? undefined,
    dueDay: card?.dueDay ?? undefined,
    color: card?.color ?? CARD_COLORS[0],
    isDefault: card?.isDefault ?? false,
  }
}

function CreditCardDialog({
  card,
  trigger,
  onSuccessCallback,
}: CreditCardDialogProps) {
  const t = useTranslations('CreditCardDialog')
  const locale = useLocale()
  const isEdit = !!card
  const [open, setOpen] = useState(false)

  const userSettings = useQuery<UserSettings>({
    queryKey: ['userSettings'],
    queryFn: () => fetch('/api/user-settings').then((res) => res.json()),
  })
  // o cartão usa a moeda escolhida no /wizard (normalmente real)
  const currency =
    card?.currency ||
    (Currencies.some((c) => c.value === userSettings.data?.currency)
      ? userSettings.data!.currency
      : 'BRL')
  const formatter = GetFormatterForCurrency(currency)

  const form = useForm<CreditCardSchemaType>({
    resolver: zodResolver(CreditCardSchema),
    defaultValues: defaultsFor(card),
  })

  // ao abrir para editar, carrega os valores atuais do cartão
  useEffect(() => {
    if (open) form.reset(defaultsFor(card))
  }, [open, card, form])

  const values = form.watch()
  const nextDates =
    values.closingDay && values.dueDay
      ? getNextInvoiceDates(Number(values.closingDay), Number(values.dueDay))
      : null

  const queryClient = useQueryClient()
  const toastId = card ? `credit-card-${card.id}` : 'create-credit-card'

  const { mutate, isPending } = useMutation({
    // wrapper: o React Query passa um 2º argumento que Server Actions não aceitam
    mutationFn: (data: CreditCardSchemaType) =>
      card
        ? UpdateCreditCard({ ...data, id: card.id })
        : CreateCreditCard(data),
    onSuccess: async (saved) => {
      toast.success(
        isEdit
          ? t('cardUpdated', { name: saved.name })
          : t('cardAdded', { name: saved.name }),
        { id: toastId },
      )
      await queryClient.invalidateQueries({ queryKey: ['accounts'] })
      await queryClient.invalidateQueries({ queryKey: ['overview'] })
      form.reset(defaultsFor())
      onSuccessCallback?.()
      setOpen(false)
    },
    onError: (error) => {
      toast.error(error.message || t('somethingWentWrong'), { id: toastId })
    },
  })

  const onSubmit = (data: CreditCardSchemaType) => {
    toast.loading(isEdit ? t('savingCard') : t('addingCard'), {
      id: toastId,
    })
    mutate(data)
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button className="w-full gap-2 text-sm sm:w-auto">
            <PlusSquare className="h-4 w-4" />
            {t('newCard')}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="flex max-h-[min(94dvh,900px)] w-[calc(100vw-1rem)] max-w-2xl flex-col gap-0 overflow-hidden rounded-2xl border-border/80 bg-card p-0 shadow-2xl">
        <DialogHeader className="shrink-0 border-b px-5 py-5 pr-12 sm:px-7">
          <DialogTitle>{isEdit ? t('editCard') : t('addCard')}</DialogTitle>
          <DialogDescription>
            {t('enterTheLimitAndStatementDays')}
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-7">
          {/* palco escuro com a pré-visualização do cartão */}
          <div className="overflow-hidden rounded-xl bg-zinc-950 px-8 pb-6 pt-4">
            <div className="mx-auto w-full max-w-xs">
              <CreditCardVisual
                stacked
                name={values.name}
                color={values.color || CARD_COLORS[0]}
                cardStyle={card?.cardStyle}
                amountLabel={t('limit')}
                amount={formatter.format(Number(values.creditLimit) || 0)}
                closingDay={values.closingDay}
                dueDay={values.dueDay}
              />
            </div>
          </div>

          <Form {...form}>
            <form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)}>
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('cardName')}</FormLabel>
                    <FormControl>
                      <Input
                        placeholder={t('eGNubankVisaPlatinum')}
                        maxLength={40}
                        autoComplete="off"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <MoneyInput
                form={form}
                currency={currency}
                name="creditLimit"
                label={
                  currency === 'BRL' ? t('limitInBrazilianReais') : t('limit')
                }
                placeholder={formatter.format(0)}
              />

              <div className="grid grid-cols-2 gap-3">
                <DayField
                  control={form.control}
                  name="closingDay"
                  label={t('closingDay')}
                />
                <DayField
                  control={form.control}
                  name="dueDay"
                  label={t('dueDay')}
                />
              </div>
              <p className="-mt-2 text-xs text-muted-foreground">
                {t('day2930Or31Becomes')}
              </p>

              {nextDates && (
                <div className="flex items-center gap-2 rounded-lg border bg-muted/40 p-3 text-sm">
                  <CalendarClock className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <span>
                    {t('nextStatementClosesOn')}{' '}
                    <strong>{formatDayMonth(nextDates.closing, locale)}</strong>{' '}
                    {t('andIsDueOn')}{' '}
                    <strong>{formatDayMonth(nextDates.due, locale)}</strong>
                  </span>
                </div>
              )}

              {/* uma arte já tem as próprias cores */}
              {!isCardArt(card?.cardStyle) && (
                <FormField
                  control={form.control}
                  name="color"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('color')}</FormLabel>
                      <div className="flex flex-wrap gap-2">
                        {CARD_COLORS.map((color) => (
                          <button
                            key={color}
                            type="button"
                            aria-label={t('colorOption', { color })}
                            aria-pressed={field.value === color}
                            onClick={() => field.onChange(color)}
                            className={cn(
                              'flex h-8 w-8 items-center justify-center rounded-full ring-offset-2 ring-offset-background transition',
                              field.value === color && 'ring-2 ring-foreground',
                            )}
                            style={{ backgroundColor: color }}
                          >
                            {field.value === color && (
                              <Check className="h-4 w-4 text-white drop-shadow" />
                            )}
                          </button>
                        ))}
                      </div>
                    </FormItem>
                  )}
                />
              )}

              <FormField
                control={form.control}
                name="isDefault"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center gap-3 rounded-lg border p-3">
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                        disabled={Boolean(card?.isDefault)}
                      />
                    </FormControl>
                    <div className="space-y-0.5">
                      <FormLabel>{t('defaultCard')}</FormLabel>
                      <FormDescription>
                        {t('preselectedWhenYouCreateTransactions')}
                      </FormDescription>
                    </div>
                  </FormItem>
                )}
              />
            </form>
          </Form>
        </div>

        <DialogFooter className="shrink-0 gap-2 border-t bg-card px-5 py-4 sm:px-7">
          <DialogClose asChild>
            <Button type="button" variant="secondary">
              {t('cancel')}
            </Button>
          </DialogClose>
          <Button
            type="button"
            disabled={isPending}
            onClick={form.handleSubmit(onSubmit)}
          >
            {isPending ? (
              <Loader2 className="animate-spin" />
            ) : isEdit ? (
              t('saveChanges')
            ) : (
              t('addCard')
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export default CreditCardDialog

function DayField({
  control,
  name,
  label,
}: {
  control: ReturnType<typeof useForm<CreditCardSchemaType>>['control']
  name: 'closingDay' | 'dueDay'
  label: string
}) {
  const t = useTranslations('CreditCardDialog')
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <Select
            value={field.value ? String(field.value) : undefined}
            onValueChange={(v) => field.onChange(Number(v))}
          >
            <FormControl>
              <SelectTrigger>
                <SelectValue placeholder={t('day')} />
              </SelectTrigger>
            </FormControl>
            <SelectContent className="max-h-64">
              {DAYS.map((day) => (
                <SelectItem key={day} value={String(day)}>
                  {t('dayOption', { value: String(day).padStart(2, '0') })}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FormMessage />
        </FormItem>
      )}
    />
  )
}
