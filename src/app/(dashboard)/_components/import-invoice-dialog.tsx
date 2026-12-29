'use client'

import { useLocale, useTranslations } from 'next-intl'
import React, { useEffect, useMemo, useRef, useState } from 'react'

import { Category } from '@prisma/client'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import type { ExtractInvoiceResult } from '../_actions/invoice'
import { importCardInvoice } from '../_actions/import-invoice'
import { scanDocument } from '@/lib/scan-document'
import { playUiSound } from '@/lib/ui-sounds'
import { usePlanGate } from '@/components/plans/plans-dialog'
import { featureCredits } from '@/lib/plan-catalog'
import { useSelectedAccount } from '@/hooks/use-selected-account'
import { usePlanErrorToast } from '@/lib/use-plan-error'

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

import AccountPicker, { useAccounts } from './account-picker'
import CreateCategoryDialog from './create-category-dialog'
import { SendItemsDialog } from '@/components/social/send-items-dialog'
import ExportShareMenu from '@/components/export/export-share-menu'
import { ExportRow } from '@/lib/export/share-export'

import { useMoney } from '@/hooks/use-money'
import { UNCATEGORIZED } from '@/lib/constants'
import { useCategoryName } from '@/hooks/use-category-name'
import { cn } from '@/lib/utils'
import { prepareUploads } from '@/lib/compress-image'
import { readPdf } from '@/lib/pdf-reader'
import {
  MAX_INVOICE_IMAGES,
  MAX_INVOICE_TEXT_CHARS,
} from '@/lib/invoice-limits'
import {
  AlertTriangle,
  CheckCircle2,
  FileUp,
  Loader,
  Repeat,
  Search,
  Sparkles,
} from 'lucide-react'

type RowState = {
  selected: boolean
  category: string | null
  /** Para quem o item foi enviado; vazio quando foi por link. */
  sentTo?: string
}

type EntryFilter =
  | 'all'
  | 'selected'
  | 'unselected'
  | 'uncategorized'
  | 'recurring'
  | 'installments'
  | 'imported'
  | 'duplicates'

const FILTERS = [
  { value: 'all', label: 'all' as const },
  { value: 'selected', label: 'selected' as const },
  { value: 'unselected', label: 'notSelected' as const },
  { value: 'uncategorized', label: 'noCategory' as const },
  { value: 'recurring', label: 'recurring' as const },
  { value: 'installments', label: 'inInstallments' as const },
  { value: 'duplicates', label: 'possibleDuplicates' as const },
  { value: 'imported', label: 'alreadyImported' as const },
] satisfies { value: EntryFilter; label: string }[]

const KIND_LABEL = {
  purchase: 'purchase' as const,
  subscription: 'subscription' as const,
  fee: 'feeInterest' as const,
  refund: 'refund' as const,
}

interface ImportInvoiceDialogProps {
  trigger: React.ReactNode
}

function ImportInvoiceDialog({ trigger }: ImportInvoiceDialogProps) {
  const t = useTranslations('ImportInvoiceDialog')
  const tColumns = useTranslations('ExportColumns')
  const tUploads = useTranslations('Uploads')
  const tPdf = useTranslations('PdfReader')
  const tScan = useTranslations('ScanDocument')
  const planErrorToast = usePlanErrorToast()
  const { accountId: selectedAccountId } = useSelectedAccount()
  const allowed = usePlanGate()
  const locale = useLocale()
  const moneyFormatter = useMoney()
  const categoryName = useCategoryName()
  // a fatura traz só o dia, sem hora nem fuso
  const formatDate = (value: string) =>
    new Date(value).toLocaleDateString(locale, {
      timeZone: 'UTC',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    })
  const [open, setOpen] = useState(false)
  // o WhatsApp manda para cá quando o PDF é grande demais
  useEffect(() => {
    const url = new URL(window.location.href)
    if (url.searchParams.get('importar') !== 'fatura') return
    url.searchParams.delete('importar')
    window.history.replaceState(window.history.state, '', url)
    setOpen(true)
  }, [])
  const [files, setFiles] = useState<File[]>([])
  const [accountId, setAccountId] = useState<string | null>(null)
  const [result, setResult] = useState<ExtractInvoiceResult | null>(null)
  const [rows, setRows] = useState<RowState[]>([])
  const [filter, setFilter] = useState<EntryFilter>('all')
  const [search, setSearch] = useState('')
  const [aiStep, setAiStep] = useState(t('preparingStatement'))

  const inputRef = useRef<HTMLInputElement | null>(null)
  // cada abertura/reset do diálogo é uma "sessão": resultados de uma análise
  // iniciada numa sessão anterior são descartados
  const sessionRef = useRef(0)
  const defaultAppliedRef = useRef(false)
  const queryClient = useQueryClient()

  // conta padrão: prefere um cartão de crédito, senão a conta padrão
  const accountsQuery = useAccounts()
  useEffect(() => {
    if (!open) {
      defaultAppliedRef.current = false
      return
    }
    // aplica a conta sugerida só uma vez por abertura, para respeitar
    // quem escolher "Sem conta vinculada"
    if (defaultAppliedRef.current || !Array.isArray(accountsQuery.data)) return
    defaultAppliedRef.current = true
    const accounts = accountsQuery.data
    const card =
      accounts.find(
        (a) => a.type === 'CREDIT_CARD' && a.id === selectedAccountId,
      ) ||
      accounts.find((a) => a.type === 'CREDIT_CARD' && a.isDefault) ||
      accounts.find((a) => a.type === 'CREDIT_CARD') ||
      accounts.find((a) => a.isDefault)
    if (card) setAccountId(card.id)
  }, [open, accountsQuery.data, selectedAccountId])

  const categoriesQuery = useQuery<Category[]>({
    queryKey: ['categories', 'expanse'],
    queryFn: () =>
      fetch('/api/categories?type=expanse').then((res) => res.json()),
  })
  const categories = Array.isArray(categoriesQuery.data)
    ? categoriesQuery.data
    : []

  const reset = () => {
    sessionRef.current += 1
    setFiles([])
    setResult(null)
    setRows([])
    setFilter('all')
    setSearch('')
  }

  const extractMutation = useMutation({
    mutationFn: async () => {
      const session = sessionRef.current
      setAiStep(t('preparingStatement'))

      // PDFs são lidos aqui no navegador: o texto (poucos KB) vai para a IA
      // em vez do arquivo, que pode ter dezenas de MB. Página escaneada vira
      // uma imagem leve.
      const texts: string[] = []
      const images: File[] = []
      for (const file of files) {
        if (file.type !== 'application/pdf') {
          images.push(file)
          continue
        }
        const pdf = await readPdf(file, tPdf)
        if (pdf.text) texts.push(`Arquivo: ${file.name}\n${pdf.text}`)
        images.push(...pdf.images)
      }

      if (images.length > MAX_INVOICE_IMAGES) {
        throw new Error(
          t('tooManyImages', { count: images.length, MAX_INVOICE_IMAGES }),
        )
      }
      const textLength = texts.reduce((acc, text) => acc + text.length, 0)
      if (textLength > MAX_INVOICE_TEXT_CHARS) {
        throw new Error(
          t('theStatementTextIsTooLong'),
        )
      }

      const formData = new FormData()
      if (images.length > 0) {
        const prepared = await prepareUploads(images, tUploads)
        if ('error' in prepared) throw new Error(prepared.error)
        prepared.files.forEach((file) => formData.append('files', file))
      }
      texts.forEach((text) => formData.append('texts', text))
      if (accountId) formData.append('accountId', accountId)
      const data = await scanDocument<ExtractInvoiceResult>(
        'invoice',
        formData,
        (message) => {
          if (session === sessionRef.current) setAiStep(message)
        },
        tScan,
      )
      return { session, data }
    },
    onSuccess: ({ session, data }) => {
      if (session !== sessionRef.current) return
      if (data.entries.length > 0) playUiSound('scan-complete')
      setResult(data)
      setRows(
        data.entries.map((entry) => ({
          // já importadas, estornos e possíveis duplicadas começam desmarcadas
          selected:
            !entry.alreadyImported &&
            !entry.possibleDuplicate &&
            entry.kind !== 'refund',
          // começa sem categoria: a sugestão da IA aparece ao lado e só é
          // aplicada quando o usuário escolhe
          category: null,
        })),
      )
      if (data.entries.length === 0) {
        toast.warning(t('noEntriesFoundInTheStatement'))
      }
    },
    onError: (error) => {
      console.error(error)
      planErrorToast(error, error.message || t('couldntAnalyzeTheStatement'))
    },
  })

  const importMutation = useMutation({
    mutationFn: async (values: Parameters<typeof importCardInvoice>[0]) => {
      const response = await importCardInvoice(values)
      if (!response.ok) throw new Error(response.error)
      return response.data
    },
    onSuccess: async ({ created, skipped }) => {
      if (created > 0) playUiSound('money-out')
      toast.success(
        skipped
          ? t('expensesCreatedSkipped', { created, skipped })
          : t('expensesCreated', { created }),
        { id: 'import-invoice' },
      )
      await queryClient.invalidateQueries({ queryKey: ['overview'] })
      await queryClient.invalidateQueries({ queryKey: ['accounts'] })
      await queryClient.invalidateQueries({ queryKey: ['transactions'] })
      reset()
      setOpen(false)
    },
    onError: (error) => {
      toast.error(error.message || t('couldntImportTheStatement'), {
        id: 'import-invoice',
      })
    },
  })

  const selectedEntries = useMemo(() => {
    if (!result) return []
    return result.entries
      .map((entry, index) => ({ entry, row: rows[index] }))
      .filter(({ row }) => row?.selected)
  }, [result, rows])

  const selectedTotal = selectedEntries.reduce(
    (acc, { entry }) => acc + entry.amount,
    0,
  )

  const isDisabled = (entry: ExtractInvoiceResult['entries'][number]) =>
    entry.alreadyImported || entry.kind === 'refund'

  // índices das linhas que passam pelo filtro e pela busca
  const visibleIndexes = useMemo(() => {
    if (!result) return []
    const term = search.trim().toLowerCase()
    return result.entries
      .map((entry, index) => ({ entry, row: rows[index], index }))
      .filter(({ entry, row }) => {
        if (term && !entry.description.toLowerCase().includes(term)) {
          return false
        }
        switch (filter) {
          case 'selected':
            return row?.selected
          case 'unselected':
            return !row?.selected
          case 'uncategorized':
            return !row?.category && !isDisabled(entry)
          case 'recurring':
            return entry.isRecurring
          case 'installments':
            return !!entry.installmentTotal
          case 'imported':
            return entry.alreadyImported
          case 'duplicates':
            return !!entry.possibleDuplicate
          default:
            return true
        }
      })
      .map(({ index }) => index)
  }, [result, rows, filter, search])

  const selectableVisible = visibleIndexes.filter(
    (index) => result && !isDisabled(result.entries[index]),
  )
  const allVisibleSelected =
    selectableVisible.length > 0 &&
    selectableVisible.every((index) => rows[index]?.selected)
  const someVisibleSelected = selectableVisible.some(
    (index) => rows[index]?.selected,
  )

  const toggleVisible = (checked: boolean) => {
    const target = new Set(selectableVisible)
    setRows((prev) =>
      prev.map((row, i) =>
        target.has(i) ? { ...row, selected: checked } : row,
      ),
    )
  }

  // aplica uma categoria (ou a sugestão da IA) só às linhas selecionadas
  const applyCategoryToSelected = (category: string | 'suggested') => {
    if (!result) return
    setRows((prev) =>
      prev.map((row, i) => {
        if (!row.selected) return row
        const next =
          category === 'suggested'
            ? result.entries[i].suggestedCategory
            : category
        return next ? { ...row, category: next } : row
      }),
    )
  }

  const exportRows = (): ExportRow[] =>
    selectedEntries.map(({ entry, row }) => ({
      [tColumns('date')]: formatDate(entry.date),
      [tColumns('description')]: entry.description,
      [tColumns('amount')]: entry.amount,
      [tColumns('type')]:
        entry.kind in KIND_LABEL
          ? t(KIND_LABEL[entry.kind as keyof typeof KIND_LABEL])
          : entry.kind,
      [tColumns('installment')]: entry.installmentTotal
        ? `${entry.installmentCurrent}/${entry.installmentTotal}`
        : '',
      [tColumns('recurring')]: entry.isRecurring ? t('yes') : t('no'),
      [tColumns('category')]: row.category || '',
      [tColumns('aiSuggestion')]: entry.suggestedCategory || '',
      [tColumns('situation')]: entry.alreadyImported
        ? t('alreadyImported2')
        : entry.possibleDuplicate
          ? t('possibleDuplicate')
          : t('new'),
    }))

  const updateRow = (index: number, patch: Partial<RowState>) =>
    setRows((prev) =>
      prev.map((row, i) => (i === index ? { ...row, ...patch } : row)),
    )

  const handleImport = () => {
    if (!result) return
    toast.loading(t('creatingExpenses'), { id: 'import-invoice' })
    importMutation.mutate({
      // a conta da análise, não a selecionada depois
      accountId: result.accountId,
      issuer: result.issuer,
      dueDate: result.dueDate,
      totalAmount: result.totalAmount,
      imageUrls: result.imageUrls,
      entries: selectedEntries.map(({ entry, row }) => ({
        date: entry.date,
        description: entry.description,
        amount: entry.amount,
        isRecurring: entry.isRecurring,
        installmentCurrent: entry.installmentCurrent,
        installmentTotal: entry.installmentTotal,
        category: row.category,
        occurrence: entry.occurrence,
      })),
    })
  }

  // enviado, o item sai da seleção: agora quem decide é a outra pessoa
  const handleSent = (name: string) =>
    setRows((prev) =>
      prev.map((row) =>
        row.selected ? { ...row, selected: false, sentTo: name } : row,
      ),
    )

  const extractedCents =
    result?.entries.reduce(
      (sum, entry) =>
        sum +
        Math.round(entry.amount * 100) * (entry.kind === 'refund' ? -1 : 1),
      0,
    ) ?? 0

  const counts = useMemo(() => {
    const entries = result?.entries || []
    return {
      recurring: entries.filter((e) => e.isRecurring).length,
      installments: entries.filter((e) => e.installmentTotal).length,
      imported: entries.filter((e) => e.alreadyImported).length,
    }
  }, [result])

  return (
    <Dialog
      open={open}
      onOpenChange={async (next) => {
        if (next && !(await allowed(featureCredits.invoicePage))) return
        setOpen(next)
        if (!next && !importMutation.isPending) reset()
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[90vh] w-[95vw] max-w-lg overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>{t('importCardStatement')}</DialogTitle>
          <DialogDescription>
            {t('uploadTheMonthlyStatementPhotosOr')}
          </DialogDescription>
        </DialogHeader>

        {!result && (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>{t('cardAccount')}</Label>
              <AccountPicker value={accountId} onChange={setAccountId} />
            </div>

            <input
              ref={inputRef}
              type="file"
              accept="image/*,application/pdf"
              multiple
              hidden
              onChange={(e) => {
                const selected = Array.from(e.target.files || []).slice(0, 6)
                setFiles(selected)
                e.target.value = ''
              }}
            />
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="flex w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed bg-card p-8 text-center text-sm hover:bg-accent/50"
            >
              <FileUp className="h-8 w-8 text-muted-foreground" />
              {files.length === 0 ? (
                <>
                  <span className="font-medium">
                    {t('clickToChooseTheStatement')}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {t('upTo6FilesPhotosOf')}
                  </span>
                </>
              ) : (
                <>
                  <span className="font-medium text-emerald-500">
                    {t('filesSelected', { count: files.length })}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {files.map((f) => f.name).join(', ')}
                  </span>
                </>
              )}
            </button>

            {extractMutation.isPending && (
              <div className="flex flex-col items-center gap-3 rounded-xl border bg-muted/50 p-4 animate-in fade-in">
                <Loader className="h-6 w-6 animate-spin" />
                <p
                  role="status"
                  className="text-center text-sm text-muted-foreground"
                >
                  {aiStep}
                </p>
              </div>
            )}
          </div>
        )}

        {result && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2 text-xs">
              {result.issuer && (
                <Badge variant="outline">{result.issuer}</Badge>
              )}
              {result.dueDate && (
                <Badge variant="outline">
                  {t('dueOn', { dueDate: formatDate(result.dueDate) })}
                </Badge>
              )}
              {result.totalAmount !== null && (
                <Badge variant="outline">
                  {t('statementTotal', { totalAmount: moneyFormatter.format(result.totalAmount) })}
                </Badge>
              )}
              <Badge variant="outline">
                {t('entryCount', { count: result.entries.length })}
              </Badge>
              {counts.recurring > 0 && (
                <Badge variant="outline">
                  {t('recurringCount', { recurring: counts.recurring })}
                </Badge>
              )}
              {counts.installments > 0 && (
                <Badge variant="outline">
                  {t('installmentCount', { installments: counts.installments })}
                </Badge>
              )}
              {counts.imported > 0 && (
                <Badge variant="secondary">
                  {t('importedCount', { imported: counts.imported })}
                </Badge>
              )}
            </div>

            {result.pageCounts.length > 1 && (
              <p className="text-xs text-muted-foreground">
                {t('entriesPerPart')} {result.pageCounts.join(' · ')}
              </p>
            )}
            {result.totalAmount !== null &&
              extractedCents !== Math.round(result.totalAmount * 100) && (
                <p
                  role="alert"
                  className="text-sm text-amber-700 dark:text-amber-400"
                >
                  {t('theEntriesReadAddUpTo')}{' '}
                  {t('checkOmissions', { extractedCents: moneyFormatter.format(extractedCents / 100) })}
                </p>
              )}

            <div className="flex flex-col gap-2">
              <div className="relative">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t('searchByDescription')}
                  className="pl-8"
                />
              </div>
              <div className="flex flex-wrap gap-1">
                {FILTERS.map((item) => (
                  <Button
                    key={item.value}
                    type="button"
                    size="sm"
                    variant={filter === item.value ? 'default' : 'outline'}
                    className="h-7 rounded-full px-3 text-xs"
                    onClick={() => setFilter(item.value)}
                  >
                    {t(item.label)}
                  </Button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2 rounded-lg border bg-muted/40 p-2 sm:flex-row sm:flex-wrap sm:items-center">
              <label className="flex items-center gap-2 px-1 text-sm">
                <Checkbox
                  checked={
                    allVisibleSelected
                      ? true
                      : someVisibleSelected
                        ? 'indeterminate'
                        : false
                  }
                  disabled={selectableVisible.length === 0}
                  onCheckedChange={(checked) => toggleVisible(checked === true)}
                />
                {t('select')}{' '}
                {visibleIndexes.length === result.entries.length
                  ? t('every')
                  : t('visible')}
              </label>
              <div className="flex flex-1 flex-wrap items-center gap-2 sm:justify-end">
                <Select
                  value=""
                  disabled={selectedEntries.length === 0}
                  onValueChange={(value) => applyCategoryToSelected(value)}
                >
                  <SelectTrigger className="h-8 w-full text-xs sm:w-56">
                    <SelectValue placeholder={t('categoryForTheSelectedEntries')} />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((category) => (
                      <SelectItem key={category.id} value={category.name}>
                        {category.icon} {categoryName(category.name)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-8 gap-1 text-xs"
                  disabled={selectedEntries.length === 0}
                  onClick={() => applyCategoryToSelected('suggested')}
                >
                  <Sparkles className="h-3 w-3" /> {t('useAiSuggestions')}
                </Button>
                <CreateCategoryDialog
                  type="expanse"
                  // só atualiza a lista: a nova categoria não é aplicada a
                  // nenhuma linha automaticamente
                  onSuccessCallback={() => categoriesQuery.refetch()}
                  trigger={
                    <Button
                      variant="outline"
                      size="sm"
                      type="button"
                      className="h-8 text-xs"
                    >
                      {t('newCategory')}
                    </Button>
                  }
                />
                <ExportShareMenu
                  className="text-xs"
                  label={t('exportSelected')}
                  disabled={selectedEntries.length === 0}
                  title={t('exportTitle', { value: result?.issuer ? ` ${result.issuer}` : '' })}
                  subtitle={t('entriesSelected', { count: selectedEntries.length })}
                  filename={`fatura-${result?.issuer ? `${result.issuer}-` : ''}${new Date().toISOString().slice(0, 10)}`}
                  currency={moneyFormatter.resolvedOptions().currency}
                  locale={locale}
                  currencyColumns={[tColumns('amount')]}
                  rows={exportRows}
                />
              </div>
            </div>

            <div className="divide-y rounded-lg border">
              {visibleIndexes.length === 0 && (
                <p className="p-6 text-center text-sm text-muted-foreground">
                  {t('noEntriesInThisFilter')}
                </p>
              )}
              {visibleIndexes.map((index) => {
                const entry = result.entries[index]
                const row = rows[index]
                const disabled = isDisabled(entry)

                return (
                  <div
                    key={`${entry.fingerprint}-${index}`}
                    className={cn(
                      'grid grid-cols-[24px_1fr] items-center gap-3 p-3 sm:grid-cols-[24px_1fr_110px_200px]',
                      disabled && 'opacity-50',
                    )}
                  >
                    <Checkbox
                      checked={row?.selected}
                      disabled={disabled}
                      onCheckedChange={(checked) =>
                        updateRow(index, { selected: checked === true })
                      }
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {entry.description}
                      </p>
                      <div className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
                        <span>{formatDate(entry.date)}</span>
                        {entry.isRecurring && (
                          <Badge
                            variant="outline"
                            className="h-5 gap-1 border-blue-500 text-[10px] text-blue-500"
                          >
                            <Repeat className="h-3 w-3" /> {t('recurring2')}
                            {entry.installmentTotal &&
                              t('installmentOf', { installmentCurrent: entry.installmentCurrent ?? 0, installmentTotal: entry.installmentTotal })}
                          </Badge>
                        )}
                        {row?.sentTo !== undefined && (
                          <Badge className="h-5 border-0 bg-sky-500/15 text-[10px] text-sky-700 dark:text-sky-300">
                            {row.sentTo
                              ? t('sentTo', { name: row.sentTo })
                              : t('sentByLink')}
                          </Badge>
                        )}
                        {entry.kind === 'fee' && (
                          <Badge variant="outline" className="h-5 text-[10px]">
                            {t('feeInterest')}
                          </Badge>
                        )}
                        {entry.kind === 'refund' && (
                          <Badge variant="outline" className="h-5 text-[10px]">
                            {t('refundNotImported')}
                          </Badge>
                        )}
                        {entry.alreadyImported && (
                          <Badge
                            variant="secondary"
                            className="h-5 gap-1 text-[10px]"
                          >
                            <CheckCircle2 className="h-3 w-3" /> {t('alreadyImported2')}
                          </Badge>
                        )}
                        {entry.possibleDuplicate && (
                          <Badge
                            variant="outline"
                            className="h-5 gap-1 border-amber-500 text-[10px] text-amber-500"
                            title={t('similarTo', { description: entry.possibleDuplicate.description, date: formatDate(entry.possibleDuplicate.date) })}
                          >
                            <AlertTriangle className="h-3 w-3" /> {t('possibleDuplicate')}
                          </Badge>
                        )}
                      </div>
                    </div>
                    <span className="col-start-2 text-sm font-semibold text-rose-500 sm:col-start-auto sm:text-right">
                      {moneyFormatter.format(entry.amount)}
                    </span>
                    <div className="col-start-2 sm:col-start-auto">
                      <Select
                        value={row?.category || ''}
                        disabled={disabled}
                        onValueChange={(value) =>
                          updateRow(index, {
                            category: value === '__none__' ? null : value,
                          })
                        }
                      >
                        <SelectTrigger className="h-8 text-xs">
                          <SelectValue placeholder={t('optionalCategory')} />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__none__">
                            {t('noCategory')}
                          </SelectItem>
                          {categories
                            .filter((c) => c.name !== UNCATEGORIZED)
                            .map((category) => (
                              <SelectItem
                                key={category.id}
                                value={category.name}
                              >
                                {category.icon} {categoryName(category.name)}
                              </SelectItem>
                            ))}
                        </SelectContent>
                      </Select>
                      {!disabled &&
                        entry.suggestedCategory &&
                        row?.category !== entry.suggestedCategory && (
                          <button
                            type="button"
                            className="mt-1 flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground"
                            onClick={() =>
                              updateRow(index, {
                                category: entry.suggestedCategory,
                              })
                            }
                          >
                            <Sparkles className="h-3 w-3" /> {t('suggestion')}{' '}
                            {entry.suggestedCategory}
                          </button>
                        )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        <DialogFooter className="gap-2 sm:items-center sm:justify-between sm:gap-0">
          {result ? (
            <>
              <span className="text-sm text-muted-foreground">
                {t('selectedCount', { count: selectedEntries.length })}{' '}
                {moneyFormatter.format(selectedTotal)}
              </span>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" type="button" onClick={reset}>
                  {t('back')}
                </Button>
                <SendItemsDialog
                  issuer={result.issuer}
                  total={moneyFormatter.format(selectedTotal)}
                  entries={selectedEntries.map(({ entry, row }) => ({
                    date: entry.date,
                    description: entry.description.slice(0, 200),
                    amount: entry.amount,
                    isRecurring: entry.isRecurring,
                    installmentCurrent: entry.installmentCurrent,
                    installmentTotal: entry.installmentTotal,
                    category: row.category ?? entry.suggestedCategory,
                    occurrence: entry.occurrence,
                  }))}
                  onSent={handleSent}
                />
                <Button
                  type="button"
                  disabled={
                    selectedEntries.length === 0 || importMutation.isPending
                  }
                  onClick={handleImport}
                >
                  {importMutation.isPending ? (
                    <Loader className="animate-spin" />
                  ) : (
                    t('createExpenses', { count: selectedEntries.length })
                  )}
                </Button>
              </div>
            </>
          ) : (
            <Button
              type="button"
              className="sm:ml-auto"
              disabled={files.length === 0 || extractMutation.isPending}
              onClick={() => extractMutation.mutate()}
            >
              {extractMutation.isPending ? (
                <Loader className="animate-spin" />
              ) : (
                t('analyzeStatement')
              )}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export default ImportInvoiceDialog
