'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react'

import { Category } from '@prisma/client'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { download, generateCsv, mkConfig } from 'export-to-csv'

import type { ExtractInvoiceResult } from '../_actions/invoice'
import { importCardInvoice } from '../_actions/import-invoice'
import { scanDocument } from '@/lib/scan-document'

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
  Download,
  FileUp,
  Loader,
  Repeat,
  Search,
  Sparkles,
} from 'lucide-react'

const moneyFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
})

const formatDate = (value: string) => {
  const [y, m, d] = value.split('-')
  return `${d}/${m}/${y}`
}

type RowState = { selected: boolean; category: string | null }

type EntryFilter =
  | 'all'
  | 'selected'
  | 'unselected'
  | 'uncategorized'
  | 'recurring'
  | 'installments'
  | 'imported'
  | 'duplicates'

const FILTERS: { value: EntryFilter; label: string }[] = [
  { value: 'all', label: 'Todos' },
  { value: 'selected', label: 'Selecionados' },
  { value: 'unselected', label: 'Não selecionados' },
  { value: 'uncategorized', label: 'Sem categoria' },
  { value: 'recurring', label: 'Recorrentes' },
  { value: 'installments', label: 'Parcelados' },
  { value: 'duplicates', label: 'Possíveis duplicadas' },
  { value: 'imported', label: 'Já importados' },
]

const KIND_LABEL: Record<string, string> = {
  purchase: 'Compra',
  subscription: 'Assinatura',
  fee: 'Tarifa / juros',
  refund: 'Estorno',
}

interface ImportInvoiceDialogProps {
  trigger: React.ReactNode
}

function ImportInvoiceDialog({ trigger }: ImportInvoiceDialogProps) {
  const [open, setOpen] = useState(false)
  const [files, setFiles] = useState<File[]>([])
  const [accountId, setAccountId] = useState<string | null>(null)
  const [result, setResult] = useState<ExtractInvoiceResult | null>(null)
  const [rows, setRows] = useState<RowState[]>([])
  const [filter, setFilter] = useState<EntryFilter>('all')
  const [search, setSearch] = useState('')
  const [aiStep, setAiStep] = useState('Preparando fatura…')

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
      accounts.find((a) => a.type === 'CREDIT_CARD' && a.isDefault) ||
      accounts.find((a) => a.type === 'CREDIT_CARD') ||
      accounts.find((a) => a.isDefault)
    if (card) setAccountId(card.id)
  }, [open, accountsQuery.data])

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
      setAiStep('Preparando fatura…')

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
        const pdf = await readPdf(file)
        if (pdf.text) texts.push(`Arquivo: ${file.name}\n${pdf.text}`)
        images.push(...pdf.images)
      }

      if (images.length > MAX_INVOICE_IMAGES) {
        throw new Error(
          `São ${images.length} imagens/páginas escaneadas; o limite é ${MAX_INVOICE_IMAGES} por envio. Envie a fatura em partes.`,
        )
      }
      const textLength = texts.reduce((acc, text) => acc + text.length, 0)
      if (textLength > MAX_INVOICE_TEXT_CHARS) {
        throw new Error(
          'O texto da fatura é grande demais para uma análise. Envie em partes (menos páginas por vez).',
        )
      }

      const formData = new FormData()
      if (images.length > 0) {
        const prepared = await prepareUploads(images)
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
      )
      return { session, data }
    },
    onSuccess: ({ session, data }) => {
      if (session !== sessionRef.current) return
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
        toast.warning('Nenhum lançamento encontrado na fatura')
      }
    },
    onError: (error) => {
      console.error(error)
      toast.error(error.message || 'Não foi possível analisar a fatura')
    },
  })

  const importMutation = useMutation({
    mutationFn: async (values: Parameters<typeof importCardInvoice>[0]) => {
      const response = await importCardInvoice(values)
      if (!response.ok) throw new Error(response.error)
      return response.data
    },
    onSuccess: async ({ created, skipped }) => {
      toast.success(
        `${created} despesa(s) criada(s)${skipped ? `, ${skipped} ignorada(s) por já existirem` : ''} 🎉`,
        { id: 'import-invoice' },
      )
      await queryClient.invalidateQueries({ queryKey: ['overview'] })
      await queryClient.invalidateQueries({ queryKey: ['accounts'] })
      await queryClient.invalidateQueries({ queryKey: ['transactions'] })
      reset()
      setOpen(false)
    },
    onError: (error) => {
      toast.error(error.message || 'Erro ao importar a fatura', {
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

  const handleExport = () => {
    if (selectedEntries.length === 0) return
    const csvConfig = mkConfig({
      fieldSeparator: ';',
      decimalSeparator: ',',
      useKeysAsHeaders: true,
      useBom: true,
      filename: `fatura-${result?.issuer ? `${result.issuer.toLowerCase().replace(/\s+/g, '-')}-` : ''}${new Date().toISOString().slice(0, 10)}`,
    })
    const data = selectedEntries.map(({ entry, row }) => ({
      Data: formatDate(entry.date),
      Descrição: entry.description,
      Valor: entry.amount,
      Tipo: KIND_LABEL[entry.kind] || entry.kind,
      Parcela: entry.installmentTotal
        ? `${entry.installmentCurrent}/${entry.installmentTotal}`
        : '',
      Recorrente: entry.isRecurring ? 'Sim' : 'Não',
      Categoria: row.category || '',
      'Sugestão da IA': entry.suggestedCategory || '',
      Situação: entry.alreadyImported
        ? 'Já importada'
        : entry.possibleDuplicate
          ? 'Possível duplicada'
          : 'Nova',
    }))
    download(csvConfig)(generateCsv(csvConfig)(data))
  }

  const updateRow = (index: number, patch: Partial<RowState>) =>
    setRows((prev) =>
      prev.map((row, i) => (i === index ? { ...row, ...patch } : row)),
    )

  const handleImport = () => {
    if (!result) return
    toast.loading('Criando despesas...', { id: 'import-invoice' })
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
      onOpenChange={(next) => {
        setOpen(next)
        if (!next && !importMutation.isPending) reset()
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[90vh] w-[95vw] max-w-lg overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>Importar fatura do cartão 💳</DialogTitle>
          <DialogDescription>
            Envie a fatura mensal (fotos ou PDF). A IA lista cada lançamento e
            você revisa antes de criar as despesas.
          </DialogDescription>
        </DialogHeader>

        {!result && (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Cartão / conta</Label>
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
                    Clique para escolher a fatura
                  </span>
                  <span className="text-xs text-muted-foreground">
                    Até 6 arquivos: fotos de cada página ou o PDF da fatura
                    (qualquer tamanho, até 20 páginas)
                  </span>
                </>
              ) : (
                <>
                  <span className="font-medium text-emerald-500">
                    {files.length} arquivo(s) selecionado(s)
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
                  Vencimento {formatDate(result.dueDate)}
                </Badge>
              )}
              {result.totalAmount !== null && (
                <Badge variant="outline">
                  Total da fatura {moneyFormatter.format(result.totalAmount)}
                </Badge>
              )}
              <Badge variant="outline">
                {result.entries.length} lançamento(s)
              </Badge>
              {counts.recurring > 0 && (
                <Badge variant="outline">
                  {counts.recurring} recorrente(s)
                </Badge>
              )}
              {counts.installments > 0 && (
                <Badge variant="outline">
                  {counts.installments} parcelado(s)
                </Badge>
              )}
              {counts.imported > 0 && (
                <Badge variant="secondary">
                  {counts.imported} já importado(s)
                </Badge>
              )}
            </div>

            {result.pageCounts.length > 1 && (
              <p className="text-xs text-muted-foreground">
                Lançamentos por parte: {result.pageCounts.join(' · ')}
              </p>
            )}
            {result.totalAmount !== null &&
              extractedCents !== Math.round(result.totalAmount * 100) && (
                <p
                  role="alert"
                  className="text-sm text-amber-700 dark:text-amber-400"
                >
                  Os lançamentos lidos somam{' '}
                  {moneyFormatter.format(extractedCents / 100)}. Confira
                  possíveis omissões, repetições ou créditos antes de importar.
                </p>
              )}

            <div className="flex flex-col gap-2">
              <div className="relative">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar pela descrição..."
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
                    {item.label}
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
                Selecionar{' '}
                {visibleIndexes.length === result.entries.length
                  ? 'todos'
                  : 'visíveis'}
              </label>
              <div className="flex flex-1 flex-wrap items-center gap-2 sm:justify-end">
                <Select
                  value=""
                  disabled={selectedEntries.length === 0}
                  onValueChange={(value) => applyCategoryToSelected(value)}
                >
                  <SelectTrigger className="h-8 w-full text-xs sm:w-56">
                    <SelectValue placeholder="Categoria para os selecionados" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((category) => (
                      <SelectItem key={category.id} value={category.name}>
                        {category.icon} {category.name}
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
                  <Sparkles className="h-3 w-3" /> Usar sugestões da IA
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
                      Nova categoria
                    </Button>
                  }
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-8 gap-1 text-xs"
                  disabled={selectedEntries.length === 0}
                  onClick={handleExport}
                >
                  <Download className="h-3 w-3" /> Exportar planilha
                </Button>
              </div>
            </div>

            <div className="divide-y rounded-lg border">
              {visibleIndexes.length === 0 && (
                <p className="p-6 text-center text-sm text-muted-foreground">
                  Nenhum lançamento neste filtro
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
                            <Repeat className="h-3 w-3" /> Recorrente
                            {entry.installmentTotal &&
                              ` · Parcela ${entry.installmentCurrent} de ${entry.installmentTotal}`}
                          </Badge>
                        )}
                        {entry.kind === 'fee' && (
                          <Badge variant="outline" className="h-5 text-[10px]">
                            Tarifa / juros
                          </Badge>
                        )}
                        {entry.kind === 'refund' && (
                          <Badge variant="outline" className="h-5 text-[10px]">
                            Estorno (não importado)
                          </Badge>
                        )}
                        {entry.alreadyImported && (
                          <Badge
                            variant="secondary"
                            className="h-5 gap-1 text-[10px]"
                          >
                            <CheckCircle2 className="h-3 w-3" /> Já importada
                          </Badge>
                        )}
                        {entry.possibleDuplicate && (
                          <Badge
                            variant="outline"
                            className="h-5 gap-1 border-amber-500 text-[10px] text-amber-500"
                            title={`Parecida com "${entry.possibleDuplicate.description}" em ${formatDate(entry.possibleDuplicate.date)}`}
                          >
                            <AlertTriangle className="h-3 w-3" /> Possível
                            duplicada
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
                          <SelectValue placeholder="Categoria opcional" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__none__">
                            Sem categoria
                          </SelectItem>
                          {categories
                            .filter((c) => c.name !== 'Sem categoria')
                            .map((category) => (
                              <SelectItem
                                key={category.id}
                                value={category.name}
                              >
                                {category.icon} {category.name}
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
                            <Sparkles className="h-3 w-3" /> Sugestão:{' '}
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
                {selectedEntries.length} selecionada(s) ·{' '}
                {moneyFormatter.format(selectedTotal)}
              </span>
              <div className="flex gap-2">
                <Button variant="secondary" type="button" onClick={reset}>
                  Voltar
                </Button>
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
                    `Criar ${selectedEntries.length} despesa(s)`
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
                'Analisar fatura'
              )}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export default ImportInvoiceDialog
