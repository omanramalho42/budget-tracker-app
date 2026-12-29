'use client'

import { useLocale, useTranslations } from 'next-intl'
import React, { useEffect, useState } from 'react'

import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import { UserSettings } from '@prisma/client'

import {
  AccountSchema,
  type AccountSchemaType,
  BANK_ACCOUNT_TYPES,
  BankAccountTypeLabel,
  CARD_COLORS,
} from '@/schema/account'

import { SaveAccount } from '../_actions/accounts'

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
import { AccountIcon } from '@/components/account-icon'
import { CreditCardVisual } from '@/components/credit-card-visual'

import { Currencies } from '@/lib/currencies'
import { GetFormatterForCurrency } from '@/lib/helpers'
import { isCardArt } from '@/lib/card-styles'
import { formatDayMonth, getNextInvoiceDates } from '@/lib/credit-card'
import { cn } from '@/lib/utils'

import { CalendarClock, Check, Loader2, PlusSquare } from 'lucide-react'

type CardAccount = GetAccountsResponseType[number]

interface AccountDialogProps {
  // com uma conta ou cartão, o diálogo edita; sem, cadastra
  card?: CardAccount
  trigger?: React.ReactNode
  onSuccessCallback?: () => void
}

/** O mais usado primeiro. */
const TYPES = [
  'CREDIT_CARD',
  ...BANK_ACCOUNT_TYPES.filter((type) => type !== 'CREDIT_CARD'),
] as const

const DAYS = Array.from({ length: 31 }, (_, i) => i + 1)

function defaultsFor(card?: CardAccount): Partial<AccountSchemaType> {
  return {
    id: card?.id,
    type: card?.type ?? 'CREDIT_CARD',
    name: card?.name ?? '',
    creditLimit: card?.creditLimit ?? undefined,
    closingDay: card?.closingDay ?? undefined,
    dueDay: card?.dueDay ?? undefined,
    balance: undefined,
    color: card?.color ?? CARD_COLORS[0],
    isDefault: card?.isDefault ?? false,
  }
}

function AccountDialog({
  card,
  trigger,
  onSuccessCallback,
}: AccountDialogProps) {
  const t = useTranslations('AccountDialog')
  const tType = useTranslations('Validation')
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

  const form = useForm<AccountSchemaType>({
    resolver: zodResolver(AccountSchema),
    defaultValues: defaultsFor(card),
  })

  // ao abrir para editar, carrega os valores atuais do cartão
  useEffect(() => {
    if (open) form.reset(defaultsFor(card))
  }, [open, card, form])

  const values = form.watch()
  const isCard = values.type === 'CREDIT_CARD'
  const nextDates =
    isCard && values.closingDay && values.dueDay
      ? getNextInvoiceDates(Number(values.closingDay), Number(values.dueDay))
      : null

  const queryClient = useQueryClient()
  const toastId = card ? `credit-card-${card.id}` : 'create-credit-card'

  const { mutate, isPending } = useMutation({
    // wrapper: o React Query passa um 2º argumento que Server Actions não aceitam
    mutationFn: (data: AccountSchemaType) => SaveAccount(data),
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

  const onSubmit = (data: AccountSchemaType) => {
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
            {t(isCard ? 'enterTheLimitAndStatementDays' : 'enterTheBalance')}
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-7">
          {/* palco escuro com a pré-visualização do cartão */}
          <div className="overflow-hidden rounded-xl bg-zinc-950 px-8 pb-6 pt-4">
            <div className="mx-auto w-full max-w-xs">
              <CreditCardVisual
                stacked
                type={values.type}
                name={values.name}
                color={values.color || CARD_COLORS[0]}
                cardStyle={card?.cardStyle}
                amountLabel={t(isCard ? 'limit' : 'balance')}
                amount={formatter.format(
                  isCard
                    ? Number(values.creditLimit) || 0
                    : (values.balance ?? card?.balance ?? 0),
                )}
                closingDay={values.closingDay}
                dueDay={values.dueDay}
              />
            </div>
          </div>

          <Form {...form}>
            <form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)}>
              <FormField
                control={form.control}
                name="type"
                render={({ field }) => (
                  <fieldset className="min-w-0">
                    <legend className="mb-2 text-sm font-medium">
                      {t('type')}
                    </legend>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {TYPES.map((type) => (
                        <button
                          key={type}
                          type="button"
                          aria-pressed={field.value === type}
                          onClick={() => {
                            field.onChange(type)
                            form.clearErrors()
                          }}
                          className={cn(
                            'flex min-h-11 items-center gap-2 rounded-xl border px-3 py-2 text-left text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                            field.value === type &&
                              'border-primary bg-primary/15',
                          )}
                        >
                          <AccountIcon
                            type={type}
                            className="size-4 shrink-0"
                          />
                          {tType(BankAccountTypeLabel[type])}
                        </button>
                      ))}
                    </div>
                  </fieldset>
                )}
              />

              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t(isCard ? 'cardName' : 'accountName')}
                    </FormLabel>
                    <FormControl>
                      <Input
                        placeholder={t(`example_${values.type}`)}
                        maxLength={40}
                        autoComplete="off"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {isCard ? (
                <>
                  <MoneyInput
                    key="limit"
                    form={form}
                    currency={currency}
                    name="creditLimit"
                    label={
                      currency === 'BRL'
                        ? t('limitInBrazilianReais')
                        : t('limit')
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
                </>
              ) : (
                <div className="space-y-2">
                  <MoneyInput
                    key="balance"
                    form={form}
                    currency={currency}
                    allowNegative
                    name="balance"
                    label={t('howMuchYouHave')}
                    placeholder={formatter.format(card?.balance ?? 0)}
                  />
                  <p className="text-xs text-muted-foreground">
                    {t(isEdit ? 'balanceKeep' : 'balanceHint')}
                  </p>
                </div>
              )}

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

export default AccountDialog

function DayField({
  control,
  name,
  label,
}: {
  control: ReturnType<typeof useForm<AccountSchemaType>>['control']
  name: 'closingDay' | 'dueDay'
  label: string
}) {
  const t = useTranslations('AccountDialog')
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
