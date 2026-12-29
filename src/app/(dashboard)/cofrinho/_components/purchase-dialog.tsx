'use client'

import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2, ScanLine } from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'

import MoneyInput from '@/components/money-input'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Form } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { useMoney, useUserSettings } from '@/hooks/use-money'
import { formatCnpj } from '@/lib/cnpj'
import { DEFAULT_CURRENCY } from '@/lib/currencies'
import { purchaseItems, sameProduct } from '@/lib/direct-purchase'
import { localToday, parseDay } from '@/lib/reminders'
import { playUiSound } from '@/lib/ui-sounds'
import { WARRANTIES } from '@/lib/wishes'
import {
  AddPurchaseSchema,
  type AddPurchaseInput,
} from '@/schema/direct-purchase'

import { AddCompany, GetCompanyPrices } from '../../_actions/companies'
import { AddPurchase, SetPurchasePhoto } from '../../_actions/direct-purchases'
import AccountPicker, { useAccounts } from '../../_components/account-picker'
import CategoryPicker from '../../_components/category-picker'
import CompanyLookup, {
  useCompanyLookup,
} from '../../_components/company-lookup'
import ReceiptScannerDialog, {
  type ScannedReceipt,
} from '../../_components/receipt-scanner-dialog'

import { ProductPhotoField, ProofField } from './file-fields'
import { usePhotoReducer, useProofUpload } from './use-proof-upload'

type Fields = {
  title: string
  description: string
  price?: number | null
  date: string
  merchant: string
  cnpj: string
}

/** Produto já comprado: dados, nota, recibo e garantia, sem pesquisar nada. */
export function PurchaseDialog({
  onClose,
  onSaved,
}: {
  onClose: () => void
  onSaved: () => void
}) {
  const t = useTranslations('Wishes')
  const format = useFormatter()
  const money = useMoney()
  const client = useQueryClient()
  const currency = useUserSettings().data?.currency || DEFAULT_CURRENCY
  const accounts = useAccounts().data
  const uploadProof = useProofUpload()
  const reduce = usePhotoReducer()

  const form = useForm<Fields>({
    defaultValues: {
      title: '',
      description: '',
      date: localToday(),
      merchant: '',
      cnpj: '',
    },
  })
  const [scan, setScan] = useState<ScannedReceipt | null>(null)
  const [chosen, setChosen] = useState(0)
  const [photo, setPhoto] = useState<File | null>(null)
  const [invoice, setInvoice] = useState<File | null>(null)
  const [receipt, setReceipt] = useState<File | null>(null)
  // undefined: a pessoa ainda não mexeu, vale a conta principal
  const [pickedAccount, setPickedAccount] = useState<string | null>()
  const [category, setCategory] = useState('')
  const [warranty, setWarranty] = useState('12')
  const [record, setRecord] = useState(true)
  const [invalid, setInvalid] = useState(false)
  const sending = useRef(false)

  const accountId =
    pickedAccount !== undefined
      ? pickedAccount
      : ((Array.isArray(accounts) ? accounts : []).find(
          (account) => account.isDefault && account.currency === currency,
        )?.id ?? null)

  const [title, price, cnpj] = form.watch(['title', 'price', 'cnpj'])
  const lookup = useCompanyLookup(cnpj, 'expanse', true)
  // o nome da empresa preenche a loja, sem apagar o que a pessoa escreveu
  const filledStore = useRef('')
  const { setValue, getValues } = form
  useEffect(() => {
    if (!lookup.name) return
    const written = getValues('merchant').trim()
    if (written && written !== filledStore.current) return
    filledStore.current = lookup.name
    setValue('merchant', lookup.name)
  }, [lookup.name, getValues, setValue])

  const items = scan?.items ?? []
  const prices = useQuery({
    queryKey: ['company-prices', lookup.cnpj],
    queryFn: () => GetCompanyPrices(lookup.cnpj),
    enabled: lookup.valid,
  })
  const products = lookup.valid ? (prices.data?.products ?? []) : []
  const known =
    sameProduct(products, items[chosen]?.name ?? '') ??
    sameProduct(products, title)
  // com vários itens, o gasto é a nota inteira e não só este produto
  const total =
    scan && items.length > 1 ? Math.max(scan.amount, price ?? 0) : (price ?? 0)

  const choose = (index: number, from = items) => {
    const item = from[index]
    const written = getValues('title').trim()
    if (!written || written === items[chosen]?.name.trim().slice(0, 200))
      setValue('title', item.name.trim().slice(0, 200))
    setValue('price', item.totalPrice)
    setChosen(index)
  }
  const applyScan = (result: ScannedReceipt) => {
    setScan(result)
    setInvoice(null)
    if (result.merchant) {
      filledStore.current = result.merchant.trim()
      setValue('merchant', result.merchant.trim().slice(0, 180))
    }
    setValue('cnpj', result.cnpj && formatCnpj(result.cnpj))
    if (/^\d{4}-\d{2}-\d{2}$/.test(result.date) && result.date <= localToday())
      setValue('date', result.date)
    if (!result.items.length) {
      setChosen(0)
      if (!getValues('title').trim())
        setValue('title', result.description.slice(0, 200))
      if (result.amount) setValue('price', result.amount)
      return
    }
    // quem guarda a nota quase sempre quer o item mais caro
    const priciest = result.items.reduce(
      (best, item, index) =>
        item.totalPrice > result.items[best].totalPrice ? index : best,
      0,
    )
    choose(priciest, result.items)
    // um item só: vale o total pago, já com frete ou desconto
    if (result.items.length === 1 && result.amount)
      setValue('price', result.amount)
  }

  const save = useMutation({
    mutationFn: async (input: AddPurchaseInput) => {
      const result = await AddPurchase(input)
      if ('full' in result) return { full: true as const }
      // uma foto por envio: se uma falhar, a compra e as outras continuam
      const uploads = [
        ...(photo
          ? [
              async () => {
                const data = new FormData()
                data.append('id', result.id)
                data.append('photo', await reduce(photo))
                await SetPurchasePhoto(data)
              },
            ]
          : []),
        ...(invoice ? [() => uploadProof(result.id, 'invoice', invoice)] : []),
        ...(receipt ? [() => uploadProof(result.id, 'receipt', receipt)] : []),
      ]
      let failed = 0
      for (const upload of uploads)
        try {
          await upload()
        } catch {
          failed++
        }
      return { failed, linked: result.linked }
    },
    onSuccess: async (result, input) => {
      if ('full' in result) {
        toast.error(t('listFull'))
        return
      }
      playUiSound('money-out')
      if (result.failed)
        toast.warning(t('purchasePartial', { count: result.failed }))
      else toast.success(t(result.linked ? 'purchaseLinked' : 'purchaseSaved'))
      onSaved()
      // quem compartilha preços não precisa salvar a empresa à parte
      if (input.cnpj && lookup.sharing && !lookup.saved)
        AddCompany(input.cnpj, lookup.found ? undefined : input.merchant)
          .then(() => client.invalidateQueries({ queryKey: ['companies'] }))
          .catch(() => console.error('Falha ao salvar a empresa no catálogo'))
      client.removeQueries({ queryKey: ['company-lookup'] })
      // o lançamento muda saldos, histórico e análises de outras telas
      await client.invalidateQueries()
    },
    onError: () => toast.error(t('failed')),
    onSettled: () => {
      sending.current = false
    },
  })

  const submit = form.handleSubmit((values) => {
    if (sending.current) return
    const paid = values.price ?? 0
    const input = {
      ...values,
      price: paid,
      total,
      category,
      accountId: record ? accountId : null,
      warrantyMonths: Number(warranty),
      record,
      items: purchaseItems(values.title.trim(), paid, items, chosen),
      invoiceUrl: scan?.url ?? null,
    }
    const ok =
      AddPurchaseSchema.safeParse(input).success && values.date <= localToday()
    setInvalid(!ok)
    if (!ok) return
    sending.current = true
    save.mutate(input)
  })

  return (
    <Dialog open onOpenChange={(open) => !open && !save.isPending && onClose()}>
      <DialogContent
        className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-2xl"
        // um toque fora não pode apagar o que já foi preenchido
        onInteractOutside={(event) => event.preventDefault()}
      >
        <DialogHeader className="text-left">
          <DialogTitle>{t('purchaseTitle')}</DialogTitle>
          <DialogDescription>{t('purchaseHint')}</DialogDescription>
        </DialogHeader>
        <ReceiptScannerDialog
          onApply={applyScan}
          trigger={
            <Button
              type="button"
              variant="outline"
              className="h-auto min-h-11 w-full gap-2 whitespace-normal"
            >
              <ScanLine aria-hidden className="size-4 shrink-0" />
              {t(scan ? 'readAgain' : 'readInvoice')}
            </Button>
          }
        />
        <Form {...form}>
          <form
            id="purchase-form"
            onSubmit={submit}
            className="min-w-0 space-y-4"
          >
            <ProductPhotoField file={photo} onPick={setPhoto} />
            {items.length > 1 && (
              <div className="space-y-2">
                <Label htmlFor="purchase-item">{t('whichItem')}</Label>
                <Select
                  value={String(chosen)}
                  onValueChange={(value) => choose(Number(value))}
                >
                  <SelectTrigger
                    id="purchase-item"
                    className="h-11 [&>span]:truncate"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="max-w-[calc(100vw-3rem)]">
                    {items.map((item, index) => (
                      <SelectItem key={index} value={String(index)}>
                        {item.name} · {money.format(item.totalPrice)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="purchase-title">{t('product')}</Label>
              <Input
                id="purchase-title"
                maxLength={200}
                list="purchase-products"
                autoComplete="off"
                className="h-11 text-base sm:text-sm"
                {...form.register('title')}
              />
              {/* o que a pessoa já comprou nesta empresa */}
              <datalist id="purchase-products">
                {products.slice(0, 50).map(({ key, name }) => (
                  <option key={key} value={name} />
                ))}
              </datalist>
            </div>
            <div className="space-y-2">
              <Label htmlFor="purchase-details">{t('details')}</Label>
              <Textarea
                id="purchase-details"
                maxLength={500}
                rows={2}
                placeholder={t('detailsHint')}
                className="text-base sm:text-sm"
                {...form.register('description')}
              />
            </div>
            <div className="space-y-2">
              <MoneyInput
                form={form}
                name="price"
                label={t('paid')}
                placeholder="0,00"
                splitSymbol
                className="h-11"
              />
              {known && (
                <p className="text-xs text-muted-foreground">
                  {t('lastPaid', {
                    price: money.format(known.price),
                    date: format.dateTime(
                      parseDay(known.points[known.points.length - 1].date),
                      { dateStyle: 'medium', timeZone: 'UTC' },
                    ),
                  })}
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="purchase-date">{t('date')}</Label>
              <Input
                id="purchase-date"
                type="date"
                max={localToday()}
                className="block h-11"
                {...form.register('date')}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="purchase-store">{t('store')}</Label>
              <Input
                id="purchase-store"
                maxLength={180}
                className="h-11 text-base sm:text-sm"
                {...form.register('merchant')}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="purchase-cnpj">{t('cnpj')}</Label>
              <Input
                id="purchase-cnpj"
                maxLength={18}
                autoComplete="off"
                className="h-11 text-base sm:text-sm"
                {...form.register('cnpj')}
              />
              <p className="text-xs text-muted-foreground">
                {t(lookup.sharing ? 'cnpjShared' : 'cnpjHint')}
              </p>
              <CompanyLookup
                lookup={lookup}
                type="expanse"
                category={category}
                onCategory={setCategory}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="purchase-warranty">{t('warranty')}</Label>
              <Select value={warranty} onValueChange={setWarranty}>
                <SelectTrigger id="purchase-warranty" className="h-11">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {WARRANTIES.map((months) => (
                    <SelectItem key={months} value={String(months)}>
                      {t('warrantyMonths', { count: months })}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <p className="text-sm font-medium leading-none">{t('attach')}</p>
              <ProofField
                kind="invoice"
                file={invoice}
                saved={Boolean(scan)}
                onChange={setInvoice}
              />
              <ProofField kind="receipt" file={receipt} onChange={setReceipt} />
            </div>
            <div className="space-y-4 rounded-xl border p-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <Label htmlFor="purchase-record">{t('record')}</Label>
                  <p
                    id="purchase-record-hint"
                    className="text-xs text-muted-foreground"
                  >
                    {!record
                      ? t('recordOff')
                      : items.length > 1
                        ? t('recordTotal', { total: money.format(total) })
                        : t('recordOn')}
                  </p>
                </div>
                <Switch
                  id="purchase-record"
                  aria-describedby="purchase-record-hint"
                  checked={record}
                  onCheckedChange={setRecord}
                />
              </div>
              {record && (
                <>
                  <div className="space-y-2">
                    <Label>{t('category')}</Label>
                    <CategoryPicker
                      type="expanse"
                      value={category}
                      onChange={setCategory}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>{t('account')}</Label>
                    <AccountPicker
                      value={accountId}
                      onChange={setPickedAccount}
                      currency={currency}
                    />
                  </div>
                </>
              )}
            </div>
            {invalid && (
              <p role="alert" className="text-sm font-medium text-destructive">
                {t('invalidPurchase')}
              </p>
            )}
          </form>
        </Form>
        <DialogFooter>
          <Button
            type="submit"
            form="purchase-form"
            className="h-11"
            disabled={save.isPending}
          >
            {save.isPending && (
              <Loader2 aria-hidden className="mr-2 size-4 animate-spin" />
            )}
            {t(save.isPending ? 'saving' : 'buyConfirm')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
