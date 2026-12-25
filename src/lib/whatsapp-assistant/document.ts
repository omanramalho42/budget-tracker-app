// Interpretação da resposta da IA. É cálculo puro (sem rede nem banco), para
// poder ser testado sem enviar imagens de verdade.
import { z } from 'zod'
import { itemDetailSchema, itemKindSchema, itemKinds } from '../item-kinds'
import {
  applyDiscounts,
  itemDiscountSchema,
  itemSizeSchema,
  itemUnits,
  itemUnitSchema,
} from '../item-measures'

// Tipos de documento que o assistente do WhatsApp reconhece
export const documentKinds = [
  'receipt', // cupom fiscal, recibo simples ou via da maquininha
  'invoice', // nota fiscal discriminando produtos e serviços
  'card_statement', // fatura ou extrato do cartão com vários lançamentos
  'transfer', // comprovante de Pix, TED, DOC ou boleto pago
] as const

// 'message' é o pedido em texto ou áudio, sem documento (ver request.ts)
export type DocumentKind = (typeof documentKinds)[number] | 'message'
export type Direction = 'expanse' | 'income'

// acima disso não lança mês a mês: o resumo avisa que vai registrar à vista
export const MAX_INSTALLMENTS = 60

const money = z.coerce.number().finite()

/** Aceita AAAA-MM-DD (com ou sem hora) e DD/MM/AA(AA). Devolve AAAA-MM-DD. */
export function parseDocumentDate(value: unknown) {
  if (typeof value !== 'string') return null
  const text = value.trim()
  const iso = /^(\d{4})-(\d{2})-(\d{2})(?:[T\s].*)?$/.exec(text)
  const br = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})(?:\s.*)?$/.exec(text)
  if (!iso && !br) return null
  const [year, month, day] = iso
    ? [iso[1], iso[2], iso[3]]
    : [br![3].length === 2 ? `20${br![3]}` : br![3], br![2], br![1]]
  const date = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`
  // descarta datas que não existem, como 31/02
  const parsed = new Date(`${date}T00:00:00Z`)
  return !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === date
    ? date
    : null
}

const documentDate = z.unknown().transform(parseDocumentDate)

const ItemSchema = z.object({
  name: z.string().trim().min(1).max(200),
  quantity: z.coerce.number().positive().catch(1),
  unitPrice: money.nonnegative(),
  totalPrice: money.nonnegative(),
  kind: itemKindSchema,
  detail: itemDetailSchema,
  unit: itemUnitSchema,
  size: itemSizeSchema,
  discount: itemDiscountSchema,
})

const EntrySchema = z.object({
  date: documentDate.pipe(z.string()),
  description: z.string().trim().min(1).max(200),
  amount: money.positive(),
  installmentCurrent: z.coerce.number().int().positive().nullish(),
  installmentTotal: z.coerce.number().int().positive().nullish(),
})

const AnalysisSchema = z.object({
  kind: z.enum([...documentKinds, 'other']),
  direction: z.enum(['expanse', 'income']).catch('expanse'),
  amount: money.positive().nullable().catch(null),
  date: documentDate,
  counterparty: z.string().trim().max(180).nullable().catch(null),
  description: z.string().trim().max(180).catch(''),
  cnpj: z.string().nullable().catch(null),
  category: z.string().trim().max(60).nullable().catch(null),
  paidByCard: z.boolean().catch(false),
  installments: z.coerce.number().int().min(1).catch(1),
  items: z.array(z.unknown()).catch([]),
  issuer: z.string().trim().max(120).nullable().catch(null),
  dueDate: documentDate,
  entries: z.array(z.unknown()).catch([]),
})

export type DocumentAnalysis = {
  kind: DocumentKind
  direction: Direction
  amount: number
  date: string
  counterparty: string | null
  description: string
  cnpj: string | null
  category: string | null
  items: Omit<z.infer<typeof ItemSchema>, 'discount'>[]
  issuer: string | null
  dueDate: string | null
  entries: z.infer<typeof EntrySchema>[]
  // opcionais: rascunhos gravados antes destes campos não os têm
  paidByCard?: boolean
  /** Número de parcelas da compra. 1 = à vista. */
  installments?: number
  /** Parcelas lidas além do limite, que serão registradas à vista. */
  unsupportedInstallments?: number
  /** O total não estava legível e foi obtido pela soma dos itens. */
  amountFromItems?: boolean
  /** Data futura ou de mais de um ano atrás: provável erro de leitura. */
  unusualDate?: boolean
}

export type UnreadableReason =
  | 'image' // mídia vazia, grande demais ou em outro formato
  | 'document' // não é um documento financeiro, ou está ilegível
  | 'amount' // documento reconhecido, sem valor legível
  | 'date' // documento reconhecido, sem data legível

export type DocumentReading =
  | { ok: true; analysis: DocumentAnalysis }
  | { ok: false; reason: UnreadableReason }

export const nullable = (type: string, description?: string) => ({
  type: [type, 'null'],
  ...(description && { description }),
})
export const object = (properties: Record<string, unknown>) => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
})

/** Formato que a IA é obrigada a seguir (Structured Outputs). */
export const documentJsonSchema = object({
  kind: { type: 'string', enum: [...documentKinds, 'other'] },
  direction: { type: 'string', enum: ['expanse', 'income'] },
  amount: nullable('number', 'Valor total pago ou recebido'),
  date: nullable('string', 'Data da compra ou do pagamento, AAAA-MM-DD'),
  counterparty: nullable(
    'string',
    'Estabelecimento, prestador ou a outra pessoa da transferência',
  ),
  description: {
    type: 'string',
    description: 'Curta, ex.: "Compras no Supermercado X", "Pix para Maria"',
  },
  cnpj: nullable('string', 'CNPJ do emitente, sem pontuação. Nunca um CPF'),
  category: nullable('string', 'Uma das categorias do usuário, ou null'),
  paidByCard: {
    type: 'boolean',
    description: 'true se o documento mostra pagamento com cartão',
  },
  installments: nullable('integer', 'Número de parcelas da compra, ou null'),
  items: {
    type: 'array',
    items: object({
      name: { type: 'string' },
      quantity: { type: 'number' },
      unitPrice: { type: 'number' },
      totalPrice: { type: 'number' },
      kind: { type: 'string', enum: [...itemKinds] },
      detail: nullable('string', 'Só em serviços, ex.: modelo do carro'),
      unit: { type: 'string', enum: [...itemUnits] },
      size: nullable('string', 'Tamanho impresso por inteiro, ex.: "1,5 L"'),
      discount: { type: 'number', description: 'Desconto do item, ou 0' },
    }),
  },
  issuer: nullable(
    'string',
    'Instituição do cartão na fatura, ou da conta do titular na transferência',
  ),
  dueDate: nullable('string', 'Vencimento da fatura de cartão, AAAA-MM-DD'),
  entries: {
    type: 'array',
    items: object({
      date: { type: 'string' },
      description: { type: 'string' },
      amount: { type: 'number' },
      installmentCurrent: nullable('integer'),
      installmentTotal: nullable('integer'),
    }),
  },
})

const round = (value: number) => Math.round(value * 100) / 100

const DAY_MS = 24 * 60 * 60 * 1000

export function isUnusualDate(date: string, today: string) {
  const days = (Date.parse(today) - Date.parse(date)) / DAY_MS
  return days < 0 || days > 366
}

/** Valida e normaliza o JSON da IA. `today` é a data atual em AAAA-MM-DD. */
export function interpretDocument(
  raw: unknown,
  today: string,
): DocumentReading {
  const parsed = AnalysisSchema.safeParse(raw)
  if (!parsed.success || parsed.data.kind === 'other')
    return { ok: false, reason: 'document' }
  const data = parsed.data
  const kind = data.kind as DocumentKind

  // descarta só as linhas ilegíveis, sem perder o documento inteiro
  const items = applyDiscounts(
    data.items.flatMap((item) => {
      const row = ItemSchema.safeParse(item)
      return row.success ? [row.data] : []
    }),
    data.amount,
  )
  const entries = data.entries.flatMap((entry) => {
    const row = EntrySchema.safeParse(entry)
    return row.success ? [row.data] : []
  })
  const cnpj = String(data.cnpj ?? '')
    .replace(/[.\s/-]/g, '')
    .toUpperCase()

  if (kind === 'card_statement') {
    if (!entries.length) return { ok: false, reason: 'document' }
    const total = round(entries.reduce((acc, e) => acc + e.amount, 0))
    return {
      ok: true,
      analysis: {
        ...data,
        kind,
        direction: 'expanse',
        amount: data.amount ?? total,
        date: data.date ?? data.dueDate ?? entries[0].date,
        cnpj: null,
        installments: 1,
        // compra parcelada pode ser antiga na fatura, mas nunca futura
        unusualDate: entries.some((entry) => entry.date > today),
        items: [],
        entries,
      },
    }
  }

  // total cortado na foto: os itens dizem quanto foi a compra. Só vale se
  // nenhuma linha se perdeu, senão a soma ficaria menor que o total.
  const itemsTotal =
    kind !== 'transfer' && items.length === data.items.length
      ? round(items.reduce((acc, item) => acc + item.totalPrice, 0))
      : 0
  const amount = data.amount ?? (itemsTotal || null)
  if (amount === null) return { ok: false, reason: 'amount' }
  if (data.date === null) return { ok: false, reason: 'date' }
  const installments = kind === 'transfer' ? 1 : data.installments
  const supported = installments <= MAX_INSTALLMENTS
  return {
    ok: true,
    analysis: {
      ...data,
      kind,
      amount: round(amount),
      amountFromItems: data.amount === null,
      date: data.date,
      unusualDate: isUnusualDate(data.date, today),
      cnpj: /^[A-Z0-9]{12}\d{2}$/.test(cnpj) ? cnpj : null,
      installments: supported ? installments : 1,
      ...(!supported && { unsupportedInstallments: installments }),
      items: kind === 'transfer' ? [] : items,
      entries: [],
    },
  }
}

/** Parcelas que serão lançadas: só gastos são parcelados. */
export function installmentCount(
  analysis: Pick<DocumentAnalysis, 'installments' | 'kind'>,
  direction: string,
) {
  return direction === 'expanse' && analysis.kind !== 'card_statement'
    ? (analysis.installments ?? 1)
    : 1
}

/**
 * Divide a compra em parcelas mensais a partir da data da compra. Os centavos
 * que não dividem exato ficam na primeira, e a soma é sempre o total.
 */
export function splitInstallments(total: number, date: string, count: number) {
  const cents = Math.round(total * 100)
  const base = Math.floor(cents / count)
  const [year, month, day] = date.split('-').map(Number)
  return Array.from({ length: count }, (_, index) => {
    // dia 31 vira o último dia nos meses mais curtos
    const lastDay = new Date(Date.UTC(year, month + index, 0)).getUTCDate()
    return {
      number: index + 1,
      amount: (index === 0 ? cents - base * (count - 1) : base) / 100,
      date: new Date(Date.UTC(year, month - 1 + index, Math.min(day, lastDay))),
    }
  })
}
