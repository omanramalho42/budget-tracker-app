'use client'

import { useLocale, useTranslations } from 'next-intl'
import React, { Fragment, useCallback, useState } from 'react'

import { zodResolver } from '@hookform/resolvers/zod'

import { TransactionType } from '@/lib/types'
import { playUiSound } from '@/lib/ui-sounds'
import { cn } from '@/lib/utils'

import { useForm } from 'react-hook-form'

import {
  CreateTransactionSchemaType,
  CreateTransactionSchema,
} from '@/schema/transaction'

import { CreateTransaction } from '../transactions/_actions/transactions/transactions'
import { useMutation, useQueryClient } from '@tanstack/react-query'

import { toast } from 'sonner'

import {
  Dialog,
  DialogHeader,
  DialogTrigger,
  DialogContent,
  DialogTitle,
  DialogFooter,
  DialogClose,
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
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import CategoryPicker from './category-picker'

import { CalendarIcon, Loader2, Repeat, ScanLine } from 'lucide-react'
import { useSelectedAccount } from '@/hooks/use-selected-account'
import MoneyInput from '@/components/money-input'
import ComparePrices from './compare-prices'
import CompanyLookup, { useCompanyLookup } from './company-lookup'
import { AddCompany } from '../_actions/companies'

import AccountPicker, { useAccounts } from './account-picker'
import ReceiptScannerDialog, {
  receiptDate,
  type ScannedReceipt,
} from './receipt-scanner-dialog'
import TransactionItemsField from './transaction-items-field'

interface CreateTransactionsDialogProps {
  trigger?: React.ReactNode
  type: TransactionType
  open?: boolean
  onOpenChange?: (open: boolean) => void
}

function LoadingField({
  loading,
  children,
}: {
  loading: boolean
  children: React.ReactNode
}) {
  return (
    <div className="relative" aria-busy={loading}>
      {children}
      {loading && (
        <Loader2 className="pointer-events-none absolute inset-y-0 right-3 my-auto h-4 w-4 animate-spin text-muted-foreground" />
      )}
    </div>
  )
}

function CreateTransactionDialog({
  trigger,
  type,
  open: controlledOpen,
  onOpenChange,
}: CreateTransactionsDialogProps) {
  const t = useTranslations('CreateTransactionDialog')
  const tType = useTranslations('TransactionType')
  const tValidation = useTranslations('Validation')
  const locale = useLocale()
  const [internalOpen, setInternalOpen] = useState<boolean>(false)
  const open = controlledOpen ?? internalOpen
  const setOpen = (next: boolean) => {
    setInternalOpen(next)
    onOpenChange?.(next)
  }
  const [transactionType, setTransactionType] = useState<TransactionType>(type)

  const form = useForm<CreateTransactionSchemaType>({
    resolver: zodResolver(CreateTransactionSchema),
    defaultValues: {
      type,
      date: new Date(),
      installments: 1,
      receiptUrl: '',
      description: '', // ✅ importante
      amount: 0, // ✅ importante
      isRecurring: false, // ✅ importante
      paymentMethod: undefined, // 👈 adicionar aqui
      accountId: null,
      merchant: '',
      cnpj: '',
      items: [],
    },
  })

  // 🏦 pré-seleciona a conta padrão ao abrir o formulário
  const accountsQuery = useAccounts()
  // a que a pessoa está vendo vem antes da principal
  const { accountId: selectedAccountId } = useSelectedAccount()
  const defaultAccountId =
    selectedAccountId ??
    (Array.isArray(accountsQuery.data)
      ? (accountsQuery.data.find((account) => account.isDefault)?.id ?? null)
      : null)

  React.useEffect(() => {
    if (open && defaultAccountId && !form.getValues('accountId')) {
      form.setValue('accountId', defaultAccountId)
    }
  }, [open, defaultAccountId, form])

  // cada conta tem o seu jeito de pagar: cartão no crédito, conta no Pix
  const accountId = form.watch('accountId')
  const accountType = Array.isArray(accountsQuery.data)
    ? accountsQuery.data.find(({ id }) => id === accountId)?.type
    : undefined
  const { paymentMethod: methodTouched } = form.formState.dirtyFields
  React.useEffect(() => {
    if (!open || methodTouched) return
    form.setValue(
      'paymentMethod',
      transactionType === 'expanse' && accountType === 'CREDIT_CARD'
        ? 'credit'
        : accountType === 'CHECKING'
          ? 'pix'
          : undefined,
    )
  }, [open, methodTouched, accountType, transactionType, form])
  // no Pix e no dinheiro, repetir é raro: fica atrás de um toque
  const [repeating, setRepeating] = useState(false)
  const showRepeat =
    !accountType ||
    accountType === 'CREDIT_CARD' ||
    repeating ||
    form.watch('isRecurring')

  const queryClient = useQueryClient()

  const handleCategoryChange = useCallback(
    (value: string) => {
      form.setValue('category', value)
    },
    [form],
  )

  const lookup = useCompanyLookup(form.watch('cnpj'), transactionType, open)
  const { found, filling, sharing, suggestion, saved } = lookup
  const companyName = lookup.name
  const companyCnpj = lookup.cnpj
  const newCategory = suggestion?.isNew ? suggestion : null

  // o que veio da última consulta, para nunca trocar o que a pessoa digitou
  const filled = React.useRef({
    cnpj: '',
    merchant: '',
    description: '',
    category: '',
  })
  React.useEffect(() => {
    if (!open || !sharing || !companyName) return
    const last = filled.current
    if (last.cnpj === companyCnpj) return
    const next = {
      cnpj: companyCnpj,
      merchant: companyName.slice(0, 180),
      description: `${transactionType === 'expanse' ? t('purchaseAt') : t('receivedFrom')} ${companyName}`,
      category: suggestion?.name ?? '',
    }
    for (const field of ['merchant', 'description', 'category'] as const) {
      const current = form.getValues(field)
      if (!current || current === last[field]) form.setValue(field, next[field])
    }
    filled.current = next
  }, [
    open,
    sharing,
    companyCnpj,
    companyName,
    suggestion,
    transactionType,
    form,
    t,
  ])
  const clearFilled = () => {
    filled.current = { cnpj: '', merchant: '', description: '', category: '' }
  }

  const { mutate, isPending } = useMutation({
    mutationFn: async (values: CreateTransactionSchemaType) => {
      return await CreateTransaction(values)
    },
    onSuccess: async (_, values) => {
      playUiSound(values.type === 'income' ? 'money-in' : 'money-out')
      toast.success(t('transactionCreated'), {
        id: 'create-transaction',
      })

      clearFilled()
      form.reset({
        amount: 0,
        category: undefined,
        date: new Date(),
        description: '',
        type: transactionType,
        installments: 1,
        receiptUrl: '',
        isRecurring: false,
        paymentMethod: undefined,
        accountId: defaultAccountId,
        merchant: '',
        cnpj: '',
        items: [],
      })

      // Invalidate and refetch
      await queryClient.invalidateQueries({
        queryKey: ['overview'],
      })
      await queryClient.invalidateQueries({ queryKey: ['accounts'] })
      await queryClient.invalidateQueries({ queryKey: ['transactions'] })
      await queryClient.invalidateQueries({ queryKey: ['assistant'] })
      await queryClient.invalidateQueries({
        queryKey: ['budget-notifications'],
      })
      if (values.newCategoryIcon) {
        await queryClient.invalidateQueries({ queryKey: ['categories'] })
      }
      // a próxima consulta já pode sugerir por esta transação
      if (values.cnpj) {
        queryClient.removeQueries({ queryKey: ['company-lookup'] })
      }

      setOpen(false)

      // quem compartilha preços não precisa salvar a empresa à parte. Se
      // falhar, a transação já está salva e a próxima compra tenta de novo
      if (values.type === 'expanse' && sharing && values.cnpj && !saved) {
        AddCompany(values.cnpj, found ? undefined : values.merchant)
          .then(() => {
            queryClient.removeQueries({ queryKey: ['company-lookup'] })
            return queryClient.invalidateQueries({ queryKey: ['companies'] })
          })
          .catch(() => console.error('Falha ao salvar a empresa no catálogo'))
      }
    },
    onError: (error) => {
      console.log(error, 'error')
      toast.error(t('somethingWentWrong'), {
        id: 'create-transaction',
      })
    },
  })

  const applyReceipt = (receipt: ScannedReceipt) => {
    form.setValue('merchant', receipt.merchant)
    form.setValue('cnpj', receipt.cnpj)
    form.setValue('receiptUrl', receipt.url)
    form.setValue('description', receipt.description)
    form.setValue('amount', receipt.amount)
    // sempre substitui: um novo recibo sem itens limpa os anteriores
    form.setValue('items', receipt.items)

    const date = receiptDate(receipt.date)
    if (date) {
      form.setValue('date', date, { shouldValidate: true, shouldDirty: true })
    }
  }

  const onSubmit = useCallback(
    (values: CreateTransactionSchemaType) => {
      // o Enter também envia o formulário
      if (filling) return
      toast.loading(t('creatingTransaction'), {
        id: 'create-transaction',
      })

      mutate({
        ...values,
        newCategoryIcon:
          newCategory && values.category === newCategory.name
            ? newCategory.icon
            : undefined,
      })
    },
    [mutate, filling, newCategory, t],
  )

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (next) {
          setRepeating(false)
          setTransactionType(type)
          form.setValue('type', type)
        }
      }}
    >
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent className="flex max-h-[min(94dvh,920px)] w-[calc(100vw-1rem)] max-w-2xl flex-col gap-0 overflow-hidden rounded-2xl border-border/80 bg-card p-0 shadow-2xl">
        <DialogHeader className="shrink-0 gap-3 border-b px-5 py-5 pr-12 text-left sm:px-7">
          <DialogTitle>{t('createTransactionTitle')}</DialogTitle>
          <div
            role="group"
            aria-label={t('transactionKind')}
            className="flex w-fit rounded-lg border bg-muted/50 p-1"
          >
            {(['income', 'expanse'] as const).map((kind) => (
              <Button
                key={kind}
                type="button"
                size="sm"
                variant={transactionType === kind ? 'default' : 'ghost'}
                aria-pressed={transactionType === kind}
                className={cn(
                  'h-8',
                  transactionType === kind &&
                    (kind === 'income'
                      ? 'bg-emerald-600 hover:bg-emerald-700'
                      : 'bg-rose-600 hover:bg-rose-700'),
                )}
                onClick={() => {
                  setTransactionType(kind)
                  form.setValue('type', kind, { shouldValidate: true })
                  form.setValue('category', undefined)
                }}
              >
                {kind === 'income' ? '+' : '−'} {tType(kind)}
              </Button>
            ))}
          </div>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-7">
          <Form {...form}>
            <form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)}>
              <ReceiptScannerDialog
                trigger={
                  <Button
                    type="button"
                    variant="outline"
                    className="gap-2 border-violet-500/50 text-violet-700 dark:text-violet-300"
                  >
                    <ScanLine aria-hidden="true" className="size-4" />
                    {t('scanReceiptWithAi')}
                  </Button>
                }
                onApply={applyReceipt}
              />

              <FormField
                control={form.control}
                name={'description'}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('description')}</FormLabel>
                    <FormControl>
                      <LoadingField loading={filling && !field.value}>
                        <Input
                          type="text"
                          value={field.value}
                          onChange={field.onChange}
                        />
                      </LoadingField>
                    </FormControl>
                    <FormDescription>
                      {t('transactionDescriptionOptional')}
                    </FormDescription>
                  </FormItem>
                )}
              />

              <MoneyInput
                form={form}
                label={t('totalAmount')}
                placeholder={t('amount')}
                name="amount"
              />

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-sm font-medium">
                  {t('store')}
                  <LoadingField loading={filling && !form.watch('merchant')}>
                    <Input
                      {...form.register('merchant')}
                      placeholder={t('storeName')}
                    />
                  </LoadingField>
                </label>
                <label className="text-sm font-medium">
                  {t('issuersCnpj')}
                  <Input
                    {...form.register('cnpj')}
                    placeholder={t('optional')}
                    maxLength={18}
                  />
                  <span className="text-xs text-destructive">
                    {form.formState.errors.cnpj && tValidation('cnpj')}
                  </span>
                </label>
              </div>
              <CompanyLookup
                lookup={lookup}
                type={transactionType}
                category={form.watch('category')}
                onCategory={handleCategoryChange}
              />
              <TransactionItemsField form={form} />
              {transactionType === 'expanse' && (
                <ComparePrices
                  cnpj={form.watch('cnpj')}
                  date={form.watch('date')}
                  items={form.watch('items') || []}
                />
              )}

              <FormField
                control={form.control}
                name="accountId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('account')}</FormLabel>
                    <FormControl>
                      <AccountPicker
                        value={field.value}
                        onChange={field.onChange}
                      />
                    </FormControl>
                    <FormDescription>
                      {t('whichAccountThisAmountComesFrom')}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="paymentMethod"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('paymentMethod')}</FormLabel>
                    <FormControl>
                      <Select
                        value={field.value}
                        onValueChange={field.onChange}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder={t('selectAMethod')} />
                        </SelectTrigger>

                        <SelectContent>
                          <SelectItem value="credit">
                            {t('creditCard')}
                          </SelectItem>
                          <SelectItem value="debit">
                            {t('debitCard')}
                          </SelectItem>
                          <SelectItem value="pix">{t('pix')}</SelectItem>
                        </SelectContent>
                      </Select>
                    </FormControl>

                    <FormDescription>
                      {t('howThisTransactionWasPaid')}
                    </FormDescription>

                    <FormMessage />
                  </FormItem>
                )}
              />

              {!showRepeat && (
                <Button
                  type="button"
                  variant="ghost"
                  className="min-h-11 w-full justify-start gap-2 px-3 text-muted-foreground"
                  onClick={() => setRepeating(true)}
                >
                  <Repeat aria-hidden className="size-4" />
                  {t('repeatThis')}
                </Button>
              )}
              {showRepeat && (
                <div className="flex items-center justify-center gap-3 rounded-lg border p-3 hover:bg-accent/50 has-[[aria-checked=true]]:border-blue-600 has-[[aria-checked=true]]:bg-blue-50 dark:has-[[aria-checked=true]]:border-blue-900 dark:has-[[aria-checked=true]]:bg-blue-950">
                  <FormField
                    control={form.control}
                    name="isRecurring"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center justify-between gap-6 rounded-lg p-2">
                        <FormControl>
                          <Switch
                            className="data-[state=checked]:border-blue-600 data-[state=checked]:bg-blue-600 data-[state=checked]:text-white dark:data-[state=checked]:border-blue-700 dark:data-[state=checked]:bg-blue-700"
                            checked={field.value}
                            onCheckedChange={field.onChange}
                          />
                        </FormControl>
                        <div className="grid gap-1.5 space-y-0.5 font-normal">
                          <FormLabel className="text-sm font-medium leading-none">
                            {t('recurringPayment')}
                          </FormLabel>
                          <FormDescription className="text-sm text-muted-foreground">
                            {t('repeatsAutomaticallyAtTheFrequencyBelow')}
                          </FormDescription>
                        </div>
                      </FormItem>
                    )}
                  />
                </div>
              )}

              <div className="flex flex-row-reverse gap-2">
                {form.watch('isRecurring') && (
                  <Fragment>
                    <FormField
                      control={form.control}
                      name="installments"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{t('noOfInstallments')}</FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              min={1}
                              value={field.value}
                              onChange={field.onChange}
                              disabled={
                                form.watch('recurrenceInterval') === 'DAILY'
                              }
                            />
                          </FormControl>
                          <FormDescription>
                            {t('setTheNumberOfInstallments')}
                          </FormDescription>
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="recurrenceInterval"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{t('recurrenceFrequency')}</FormLabel>
                          <FormControl>
                            <Select
                              // {...field}
                              value={field.value}
                              onValueChange={(value) => {
                                field.onChange(value)

                                if (value === 'DAILY') {
                                  form.setValue('installments', 1)
                                }
                              }}
                            >
                              <SelectTrigger>
                                <SelectValue
                                  placeholder={t('selectAFrequency')}
                                />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="MONTHLY">
                                  {t('monthly')}
                                </SelectItem>
                                <SelectItem value="YEARLY">
                                  {t('yearly')}
                                </SelectItem>
                                <SelectItem value="WEEKLY">
                                  {t('weekly')}
                                </SelectItem>
                                <SelectItem value="DAILY">
                                  {t('daily')}
                                </SelectItem>
                              </SelectContent>
                            </Select>
                          </FormControl>
                          <FormDescription>
                            {t('chooseHowOftenThePaymentRepeats')}
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </Fragment>
                )}
              </div>

              <div className="flex w-full flex-col gap-4 sm:flex-row">
                <FormField
                  control={form.control}
                  name={'category'}
                  render={() => (
                    <FormItem className="flex w-full flex-col">
                      <FormLabel className="mr-5">
                        {t('categoryOptional')}
                      </FormLabel>
                      <FormControl className="w-full">
                        <CategoryPicker
                          type={transactionType}
                          onChange={handleCategoryChange}
                          value={form.watch('category') ?? ''}
                          newCategory={newCategory}
                          loading={filling && !form.watch('category')}
                        />
                      </FormControl>
                      <FormDescription>
                        {t('transactionCategory')}
                      </FormDescription>
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name={'date'}
                  render={({ field }) => (
                    <FormItem className="flex w-full flex-col">
                      <FormLabel>{t('transactionDate')}</FormLabel>

                      <Popover modal>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button
                              type="button"
                              variant="outline"
                              className={cn(
                                'w-full justify-between text-left font-normal',
                                !field.value && 'text-muted-foreground',
                              )}
                            >
                              {field.value &&
                              !isNaN(new Date(field.value).getTime()) ? (
                                new Date(field.value).toLocaleDateString(
                                  locale,
                                  { dateStyle: 'long' },
                                )
                              ) : (
                                <span>{t('pickADate')}</span>
                              )}
                              <CalendarIcon className="h-4 w-4 opacity-50" />
                            </Button>
                          </FormControl>
                        </PopoverTrigger>

                        <PopoverContent
                          align="center"
                          side="bottom"
                          className="z-[9999] max-w-sm p-2"
                        >
                          <Calendar
                            mode="single"
                            selected={field.value}
                            onSelect={(value) => {
                              if (!value) return
                              field.onChange(value)
                            }}
                            initialFocus
                          />
                        </PopoverContent>
                      </Popover>

                      <FormDescription>{t('setADateForThis')}</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </form>
          </Form>
        </div>
        <DialogFooter className="shrink-0 gap-2 border-t bg-card px-5 py-4 sm:px-7">
          <DialogClose asChild>
            <Button
              type="button"
              variant={'secondary'}
              onClick={() => {
                clearFilled()
                form.reset()
              }}
            >
              {t('cancel')}
            </Button>
          </DialogClose>
          <Button
            type="button"
            disabled={isPending || filling}
            onClick={form.handleSubmit(onSubmit)}
          >
            {isPending ? (
              <Loader2 className="animate-spin" />
            ) : filling ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {t('checking')}
              </>
            ) : (
              t('create')
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export default CreateTransactionDialog
