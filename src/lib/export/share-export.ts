import type { Translate } from '@/i18n/types'
import { asString, generateCsv, mkConfig } from 'export-to-csv'

import { GetFormatterForCurrency } from '@/lib/helpers'

/**
 * Uma linha de exportação: as chaves viram o cabeçalho das colunas,
 * na ordem em que aparecem no primeiro objeto.
 */
export type ExportCell = string | number | boolean | null | undefined
export type ExportRow = Record<string, ExportCell>

export interface ExportDocumentOptions {
  /** Nome do arquivo sem extensão, ex.: "transacoes-2026-12-15" */
  filename: string
  /** Título exibido no topo do PDF e no assunto do e-mail */
  title: string
  /** Linha opcional abaixo do título (período, conta etc.) */
  subtitle?: string
  /** Colunas numéricas que são valores em dinheiro, para formatar no PDF */
  currencyColumns?: string[]
  /** Moeda usada nas colunas de dinheiro do PDF */
  currency?: string
  /** Idioma e país das datas e dos números, ex.: "pt-BR" */
  locale: string
}

export const sanitizeFilename = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '') || 'exportacao'

export function buildCsvBlob(rows: ExportRow[], t: Translate<'ExportDocument'>) {
  const config = mkConfig({
    fieldSeparator: ';',
    decimalSeparator: ',',
    useKeysAsHeaders: true,
    useBom: true,
  })
  const normalized = rows.map((row) =>
    Object.fromEntries(
      Object.entries(row).map(([key, value]) => [
        key,
        typeof value === 'boolean' ? (value ? t('yes') : t('no')) : (value ?? ''),
      ]),
    ),
  )
  const csv = asString(generateCsv(config)(normalized))
  return new Blob([csv], { type: 'text/csv;charset=utf-8' })
}

// As fontes padrão do jsPDF só cobrem Latin-1: emojis e outros símbolos
// viram lixo no PDF, então são removidos.
const toPdfText = (value: string) =>
  value
    .replace(/[^\u0020-\u00ff\u2013\u2014\u2022\u2026]/g, '')
    .replace(/\s+/g, ' ')
    .trim()

export function formatCell(
  key: string,
  value: ExportCell,
  options: Pick<
    ExportDocumentOptions,
    'currencyColumns' | 'currency' | 'locale'
  >,
  t: Translate<'ExportDocument'>,
) {
  if (value === null || value === undefined) return ''
  if (typeof value === 'boolean') return value ? t('yes') : t('no')
  if (typeof value === 'number') {
    if (options.currencyColumns?.includes(key)) {
      return GetFormatterForCurrency(options.currency || 'BRL').format(value)
    }
    return value.toLocaleString(options.locale)
  }
  return String(value)
}

export async function buildPdfBlob(
  rows: ExportRow[],
  options: ExportDocumentOptions,
  t: Translate<'ExportDocument'>,
) {
  // Carregados sob demanda para não pesar no bundle inicial
  const [{ jsPDF: JsPDF }, { autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ])

  const headers = rows.length ? Object.keys(rows[0]) : []
  const doc = new JsPDF({
    orientation: headers.length > 5 ? 'landscape' : 'portrait',
    unit: 'pt',
    format: 'a4',
  })

  const pageWidth = doc.internal.pageSize.getWidth()

  doc.setFontSize(16)
  doc.text(toPdfText(options.title), 40, 48)

  doc.setFontSize(10)
  doc.setTextColor(110)
  const generatedAt = new Date().toLocaleString(options.locale)
  const subtitle = [
    options.subtitle,
    t('itemCount', { count: rows.length }),
    t('generatedAt', { generatedAt }),
  ]
    .filter(Boolean)
    .join('  •  ')
  doc.text(toPdfText(subtitle), 40, 66, { maxWidth: pageWidth - 80 })
  doc.setTextColor(0)

  const body = rows.map((row) =>
    headers.map((key) => toPdfText(formatCell(key, row[key], options, t))),
  )

  const foot: { content: string; styles?: { halign: 'right' } }[][] = []
  if (options.currencyColumns?.length) {
    const totals = headers.map((key, index) => {
      if (index === 0) return { content: t('total') }
      if (!options.currencyColumns?.includes(key)) return { content: '' }
      const sum = rows.reduce((acc, row) => {
        const value = row[key]
        return acc + (typeof value === 'number' ? value : 0)
      }, 0)
      return {
        content: formatCell(key, sum, options, t),
        styles: { halign: 'right' as const },
      }
    })
    foot.push(totals)
  }

  autoTable(doc, {
    startY: 82,
    head: [headers.map(toPdfText)],
    body,
    foot,
    showFoot: 'lastPage',
    styles: { fontSize: 8, cellPadding: 4, overflow: 'linebreak' },
    headStyles: { fillColor: [16, 185, 129], textColor: 255 },
    footStyles: { fillColor: [240, 240, 240], textColor: 20 },
    columnStyles: Object.fromEntries(
      headers
        .map((key, index) => [index, key] as const)
        .filter(([, key]) => options.currencyColumns?.includes(key))
        .map(([index]) => [index, { halign: 'right' as const }]),
    ),
    margin: { left: 40, right: 40 },
    didDrawPage: () => {
      const pageHeight = doc.internal.pageSize.getHeight()
      doc.setFontSize(8)
      doc.setTextColor(150)
      doc.text(
        t('pageFooter', { doc: doc.getNumberOfPages() }),
        pageWidth - 40,
        pageHeight - 20,
        { align: 'right' },
      )
      doc.setTextColor(0)
    },
  })

  return doc.output('blob')
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onloadend = () => {
      const result = String(reader.result || '')
      resolve(result.slice(result.indexOf(',') + 1))
    }
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

/** Texto curto usado no corpo do WhatsApp quando o arquivo não pode ir junto */
export function buildSummaryText(
  rows: ExportRow[],
  options: ExportDocumentOptions,
  t: Translate<'ExportDocument'>,
  maxLines = 15,
) {
  const headers = rows.length ? Object.keys(rows[0]) : []
  const descriptionKey =
    headers.find((key) => /descri/i.test(key)) ?? headers[0]
  const amountKey =
    options.currencyColumns?.find((key) => headers.includes(key)) ?? undefined

  const lines = rows.slice(0, maxLines).map((row) => {
    const description = formatCell(descriptionKey, row[descriptionKey], options, t)
    const amount = amountKey
      ? formatCell(amountKey, row[amountKey], options, t)
      : ''
    return `• ${description}${amount ? ` — ${amount}` : ''}`
  })

  if (rows.length > maxLines) {
    lines.push(t('moreItems', { count: rows.length - maxLines }))
  }

  const parts = [`*${options.title}*`]
  if (options.subtitle) parts.push(options.subtitle)
  parts.push('', ...lines)

  if (amountKey) {
    const total = rows.reduce((acc, row) => {
      const value = row[amountKey]
      return acc + (typeof value === 'number' ? value : 0)
    }, 0)
    parts.push('', t('totalLine', { amountKey: formatCell(amountKey, total, options, t) }))
  }

  return parts.join('\n')
}
