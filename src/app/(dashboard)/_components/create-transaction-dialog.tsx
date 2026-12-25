'use client'

import { useLocale, useTranslations } from 'next-intl'
import React, { Fragment, useCallback, useState } from 'react'

import { zodResolver } from '@hookform/resolvers/zod'

import { TransactionType } from '@/lib/types'
import { playUiSound } from '@/lib/ui-sounds'
import { cn, fileToBase64 } from '@/lib/utils'
import { prepareUploads } from '@/lib/compress-image'

import { useForm } from 'react-hook-form'

import {
  CreateTransactionSchemaType,
  CreateTransactionSchema,
} from '@/schema/transaction'

import { CreateTransaction } from '../transactions/_actions/transactions/transactions'
import { useMutation, useQueryClient } from '@tanstack/react-query'

import { toast } from 'sonner'
import axios from 'axios'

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
  SelectValue
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import CategoryPicker from './category-picker'

import { CalendarIcon, Loader, Loader2 } from 'lucide-react'
import MoneyInput from '@/components/money-input'
import type { uploadAndScanReceipt } from '../transactions/_actions/upload-file'
import { scanDocument } from '@/lib/scan-document'
import { usePlanErrorToast } from '@/lib/use-plan-error'
import { usePlanGate } from '@/components/plans/plans-dialog'
import { featureCredits } from '@/lib/plan-catalog'
import ComparePrices from './compare-prices'
import CompanyLookup, { useCompanyLookup } from './company-lookup'
import { AddCompany } from '../_actions/companies'

import AccountPicker, { useAccounts } from './account-picker'
import TransactionItemsField from './transaction-items-field'

interface CreateTransactionsDialogProps {
  trigger: React.ReactNode
  type: TransactionType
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
}: CreateTransactionsDialogProps) {
  const t = useTranslations('CreateTransactionDialog')
  const tType = useTranslations('TransactionType')
  const tValidation = useTranslations('Validation')
  const tUploads = useTranslations('Uploads')
  const tScan = useTranslations('ScanDocument')
  const showError = usePlanErrorToast()
  const allowed = usePlanGate()
  const locale = useLocale()
  const [receiptFile, setReceiptFile] = useState<File | null>(null)

  const [loading, setLoading] = useState<boolean>(false)
  const [open, setOpen] = useState<boolean>(false)

  const [openAi, setOpenAi] = useState<boolean>(false)

  const [aiStep, setAiStep] = useState<string>('')
  const form = useForm<CreateTransactionSchemaType>({
    resolver: zodResolver(CreateTransactionSchema),
      defaultValues: {
        type,
        date: new Date(),
        installments: 1,
        receiptUrl: "",
        description: "",   // ✅ importante
        amount: 0,         // ✅ importante
        isRecurring: false, // ✅ importante
        paymentMethod: undefined, // 👈 adicionar aqui
        accountId: null,
        merchant: '', cnpj: '', items: [],
      }
  })

  // 🏦 pré-seleciona a conta padrão ao abrir o formulário
  const accountsQuery = useAccounts()
  const defaultAccountId = Array.isArray(accountsQuery.data)
    ? accountsQuery.data.find((account) => account.isDefault)?.id ?? null
    : null

  React.useEffect(() => {
    if (open && defaultAccountId && !form.getValues('accountId')) {
      form.setValue('accountId', defaultAccountId)
    }
  }, [open, defaultAccountId, form])

  const queryClient = useQueryClient()

  const handleCategoryChange = useCallback(
    (value: string) => {
      form.setValue('category', value)
    },
    [form],
  )

  const lookup = useCompanyLookup(form.watch('cnpj'), type, open)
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
      description: `${type === 'expanse' ? t('purchaseAt') : t('receivedFrom')} ${companyName}`,
      category: suggestion?.name ?? '',
    }
    for (const field of ['merchant', 'description', 'category'] as const) {
      const current = form.getValues(field)
      if (!current || current === last[field]) form.setValue(field, next[field])
    }
    filled.current = next
  }, [open, sharing, companyCnpj, companyName, suggestion, type, form])
  const clearFilled = () => {
    filled.current = { cnpj: '', merchant: '', description: '', category: '' }
  }

  const { mutate, isPending } = useMutation({
    mutationFn: async (values: CreateTransactionSchemaType) => {
      return await CreateTransaction(values)
    },
    onSuccess: async (_, values) => {
      playUiSound(type === 'income' ? 'money-in' : 'money-out')
      toast.success(t('transactionCreated'), {
        id: 'create-transaction',
      })

      clearFilled()
      form.reset({
        amount: 0,
        category: undefined,
        date: new Date(),
        description: '',
        type,
        installments: 1,
        receiptUrl: "",
        isRecurring: false,
        paymentMethod: undefined,
        accountId: defaultAccountId,
        merchant: '', cnpj: '', items: [],
      })

      // Invalidate and refetch
      await queryClient.invalidateQueries({ 
        queryKey: [
          'overview',
        ],
      })
      await queryClient.invalidateQueries({ queryKey: ['accounts'] })
      await queryClient.invalidateQueries({ queryKey: ['transactions'] })
      await queryClient.invalidateQueries({ queryKey: ['assistant'] })
      await queryClient.invalidateQueries({ queryKey: ['budget-notifications'] })
      if (values.newCategoryIcon) {
        await queryClient.invalidateQueries({ queryKey: ['categories'] })
      }
      // a próxima consulta já pode sugerir por esta transação
      if (values.cnpj) {
        queryClient.removeQueries({ queryKey: ['company-lookup'] })
      }

      setOpen((prev) => !prev)

      // quem compartilha preços não precisa salvar a empresa à parte. Se
      // falhar, a transação já está salva e a próxima compra tenta de novo
      if (type === 'expanse' && sharing && values.cnpj && !saved) {
        AddCompany(values.cnpj, found ? undefined : values.merchant)
          .then(() => {
            queryClient.removeQueries({ queryKey: ['company-lookup'] })
            return queryClient.invalidateQueries({ queryKey: ['companies'] })
          })
          .catch(() => console.error('Falha ao salvar a empresa no catálogo'))
      }
    },
    onError: (error) => {
      console.log(error ,"error")
      toast.error(t('somethingWentWrong'), {
        id: 'create-transaction',
      })
    },
  })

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
    [mutate, filling, newCategory],
  )

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="w-[95vw] max-w-lg sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-5">
          <DialogTitle>
            {t('createNewTransaction')}
            <span
              className={cn(
                'm-1',
                type === 'income' ? 'text-emerald-400' : 'text-violet-400',
              )}
            >
              {tType(type)}
            </span>
          </DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form 
            className="space-y-4"
            onSubmit={form.handleSubmit(onSubmit)}
          >
            <Dialog open={openAi} onOpenChange={async next => { if (loading || (next && !(await allowed(featureCredits.scan)))) return; setReceiptFile(null); setOpenAi(next) }}>
              <DialogTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                >
                  {t('scanReceiptWithAi')}
                </Button>
              </DialogTrigger>

              <DialogContent className="max-w-md">
                <DialogHeader>
                  <DialogTitle>{t('scanReceipt')}</DialogTitle>
                </DialogHeader>
                <Input
                  type="file"
                  accept="image/*"
                  disabled={loading}
                  onChange={e => setReceiptFile(e.target.files?.[0] || null)}
                />
                <Button
                  type="button"
                  disabled={!receiptFile || loading}
                  onClick={async () => {
                    if (!receiptFile) return
                    setLoading(true)
                    setAiStep(t('preparingImage'))

                    try {
                      // 📉 reduz fotos grandes antes de enviar
                      const prepared = await prepareUploads([receiptFile], tUploads)
                      if ('error' in prepared) {
                        toast.error(prepared.error)
                        setLoading(false)
                        return
                      }
                      const file = prepared.files[0]

                      // ✅ Crie um FormData e adicione o arquivo
                      const formData = new FormData();
                      formData.append('file', file);

                      const result = await scanDocument<Awaited<ReturnType<typeof uploadAndScanReceipt>>>('receipt', formData, setAiStep, tScan)
                      form.setValue('merchant', result.merchant)
                      form.setValue('cnpj', result.cnpj)

                      form.setValue('receiptUrl', result.url)
                      form.setValue('description', result.description)
                      form.setValue('amount', result.amount)

                      // 🧾 itens da nota (ex.: supermercado)
                      // sempre substitui: um novo recibo sem itens limpa os anteriores
                      form.setValue('items', result.items || [])

                      if (result.date) {
                        const [year, month, day] = result.date.split('-').map(Number)

                        form.setValue(
                          'date',
                          new Date(year, month - 1, day),
                          {
                            shouldValidate: true,
                            shouldDirty: true,
                          }
                        )
                      }

                      playUiSound('scan-complete')
                      setAiStep(t('itemsProcessed', { count: result.items.length }))

                      setReceiptFile(null)
                      setTimeout(() => {
                        setLoading(false)
                        setOpenAi(false)
                      }, 500)

                      toast.success(t('receiptProcessed'))
                    } catch (err) {
                      console.error(err)
                      showError(err, t('processingFailed'))
                      setLoading(false)
                    }
                  }}
                >
                  {loading ? <Loader className="animate-spin" /> : t('scan')}
                </Button>

                {loading && (
                  <div className="mt-4 p-4 rounded-xl border bg-muted/50 flex flex-col items-center gap-3 animate-in fade-in">
                    
                    <Loader className="animate-spin w-6 h-6" />

                    <p role="status" className="text-sm text-muted-foreground text-center">
                      {aiStep}
                    </p>


                  </div>
                )}
              </DialogContent>
            </Dialog>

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
              <label className="text-sm font-medium">{t('store')}
                <LoadingField loading={filling && !form.watch('merchant')}>
                  <Input {...form.register('merchant')} placeholder={t('storeName')} />
                </LoadingField>
              </label>
              <label className="text-sm font-medium">{t('issuersCnpj')}
                <Input {...form.register('cnpj')} placeholder={t('optional')} maxLength={18} />
                <span className="text-xs text-destructive">{form.formState.errors.cnpj && tValidation('cnpj')}</span>
              </label>
            </div>
            <CompanyLookup
              lookup={lookup}
              type={type}
              category={form.watch('category')}
              onCategory={handleCategoryChange}
            />
            <TransactionItemsField form={form} />
            {type === 'expanse' && <ComparePrices cnpj={form.watch('cnpj')} date={form.watch('date')} items={form.watch('items') || []} />}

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
                        <SelectItem value="credit">{t('creditCard')}</SelectItem>
                        <SelectItem value="debit">{t('debitCard')}</SelectItem>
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

            <div className='hover:bg-accent/50 flex items-center justify-center gap-3 rounded-lg border p-3 has-[[aria-checked=true]]:border-blue-600 has-[[aria-checked=true]]:bg-blue-50 dark:has-[[aria-checked=true]]:border-blue-900 dark:has-[[aria-checked=true]]:bg-blue-950'>
              <FormField
                control={form.control}
                name="isRecurring"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center gap-6 justify-between rounded-lg p-2">
                    <FormControl>
                      <Switch
                        className='data-[state=checked]:border-blue-600 data-[state=checked]:bg-blue-600 data-[state=checked]:text-white dark:data-[state=checked]:border-blue-700 dark:data-[state=checked]:bg-blue-700'
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                    <div className="grid gap-1.5 font-normal space-y-0.5">
                      <FormLabel className="text-sm leading-none font-medium">
                        {t('recurringPayment')}
                      </FormLabel>
                      <FormDescription className='text-muted-foreground text-sm'>
                        {t('repeatsAutomaticallyAtTheFrequencyBelow')}
                      </FormDescription>
                    </div>
                  </FormItem>
                )}
              />
            </div>

            <div className='flex flex-row-reverse gap-2'>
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
                            disabled={form.watch('recurrenceInterval') === 'DAILY'}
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
                              <SelectValue placeholder={t('selectAFrequency')} />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="MONTHLY">{t('monthly')}</SelectItem>
                              <SelectItem value="YEARLY">{t('yearly')}</SelectItem>
                              <SelectItem value="WEEKLY">{t('weekly')}</SelectItem>
                              <SelectItem value="DAILY">{t('daily')}</SelectItem>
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

            <div className="flex flex-col gap-4 sm:flex-row w-full">
              <FormField
                control={form.control}
                name={'category'}
                render={() => (
                  <FormItem className="flex flex-col w-full">
                    <FormLabel className="mr-5">
                      {t('categoryOptional')}
                    </FormLabel>
                    <FormControl className='w-full'>
                      <CategoryPicker
                        type={type}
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
                            {field.value && !isNaN(new Date(field.value).getTime()) ? (
                              new Date(field.value).toLocaleDateString(locale, { dateStyle: 'long' })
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

                    <FormDescription>
                      {t('setADateForThis')}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

            </div>
          </form>
        </Form>
        <DialogFooter className='gap-2 sm:gap-0'>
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
