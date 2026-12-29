// Perguntas do dia a dia ("quanto gastei ontem?"). É cálculo puro (sem rede
// nem banco), para poder ser testado. A IA só interpreta a pergunta: os
// valores da resposta vêm sempre do banco (ver answer.ts).
import { z } from 'zod'
import { nullable, parseDocumentDate } from './document'
import { formatDate, formatShortDate } from './format'
import type { Texts } from './texts'
import { MAX_RECEIPTS } from '../receipt-photos'

export const questionKinds = [
  'summary', // quanto gastou, recebeu ou sobrou, e em quê
  'list', // quais foram os lançamentos
  'balance', // saldo atual das contas
  'receipt', // a foto da nota ou do comprovante de um lançamento
  'product', // um produto comprado: preço, loja, garantia e comprovantes
] as const

export const LIST_LIMIT = 10
const MAX_CATEGORIES = 5
const MAX_ACCOUNTS = 15

const text = (max: number) =>
  z
    .string()
    .trim()
    .transform((value) => value.slice(0, max) || null)
    .nullable()
    .catch(null)

const date = z.unknown().transform(parseDocumentDate)

const QuestionSchema = z.object({
  question: z.enum(questionKinds),
  questionDirection: z.enum(['expanse', 'income', 'both']).catch('both'),
  from: date,
  to: date,
  search: text(60),
  category: text(60),
  issuer: text(120),
  amount: z.number().finite().positive().nullable().catch(null),
  receiptCount: z.number().int().min(1).max(MAX_RECEIPTS).catch(1),
})

/** Campos da pergunta no formato que a IA é obrigada a seguir. */
export const questionJsonFields = {
  question: { type: 'string', enum: [...questionKinds, 'none'] },
  questionDirection: { type: 'string', enum: ['expanse', 'income', 'both'] },
  from: nullable('string', 'Primeiro dia do período, AAAA-MM-DD, ou null'),
  to: nullable('string', 'Último dia do período, AAAA-MM-DD, ou null'),
  search: nullable('string', 'Loja, pessoa ou produto perguntado, ou null'),
  receiptCount: nullable(
    'integer',
    `Fotos pedidas, de 1 a ${MAX_RECEIPTS}, ou null`,
  ),
}

export type Question = {
  kind: (typeof questionKinds)[number]
  direction: 'expanse' | 'income' | 'both'
  /** Dias do calendário, AAAA-MM-DD. null: desde o começo. */
  from: string | null
  to: string
  category: string | null
  search: string | null
  /** Conta, banco ou cartão citado. */
  account: string | null
  /** Só quando `kind` é receipt. */
  receipt?: { amount: number | null; count: number }
}

/** Valida a pergunta lida pela IA. Devolve null se não for uma. */
export function interpretQuestion(
  raw: unknown,
  today: string,
): Question | null {
  const parsed = QuestionSchema.safeParse(raw)
  if (!parsed.success) return null
  const {
    question: kind,
    questionDirection,
    issuer,
    amount,
    receiptCount,
    ...data
  } = parsed.data

  let { from, to } = data
  if (from && to && from > to) [from, to] = [to, from]
  // sem período dito, os totais são do mês atual e a lista, a mais recente
  if (!from && !to && kind === 'summary') from = `${today.slice(0, 8)}01`
  // "este mês" vai até hoje: parcelas futuras ainda não foram gastas
  const startsInFuture = from !== null && from > today
  if (!to) to = startsInFuture ? from! : today
  else if (to > today && !startsInFuture) to = today

  return {
    kind,
    direction: questionDirection,
    from,
    to,
    category: data.category,
    search: data.search,
    account: issuer,
    ...(kind === 'receipt' && { receipt: { amount, count: receiptCount } }),
  }
}

const questionPatterns = [
  /\b(?:quanto|quantos|quantas|quais|qual|onde|em que|com que)\b.*\b(?:gast\w+|receb\w+|ganh\w+|pag(?:uei|amos)|compr\w+|sobr\w+|tenho|saldos?|despesas?|entradas?|receitas?|lancamentos?|transacoes)\b/,
  /\b(?:mostr\w+|list(?:a|ar|e)|ver|resum\w+|me (?:diz|diga|fala|fale))\b.*\b(?:gast\w+|receb\w+|saldos?|despesas?|entradas?|receitas?|lancamentos?|transacoes|compras)\b/,
  /\b(?:meus?|minhas?|ultimos|ultimas)\b.*\b(?:gastos|saldos?|despesas|entradas|receitas|lancamentos|transacoes|compras)\b/,
  // garantia ou preço de algo que comprou
  /\b(?:quando|quanto|qual|ate|tem|esta|ainda|vence|acaba|cade|onde)\b.*\bgarantia\b|\bgarantia\b.*\b(?:quando|ate|vence|acaba|vai|ainda)\b/,
  // pedir a foto de volta: "me manda a nota do mercado"
  /\b(?:mand\w+|envi\w+|reenvi\w+|mostr\w+|devolv\w+|ver|quero|cade|tem|busc\w+|ach\w+)\b.*\b(?:notas?|cupom|cupons|comprovantes?|recibos?|fotos?|imagem|imagens)\b/,
]

/** Separa uma pergunta de uma resposta ao lançamento que aguarda confirmação. */
export function looksLikeQuestion(value: string | undefined) {
  const normalized = (value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
  return questionPatterns.some((pattern) => pattern.test(normalized))
}

export type Money = (value: number, currency?: string) => string

/** Dia seguinte (ou anterior) no calendário. */
export function shiftDay(iso: string, days: number) {
  const day = new Date(`${iso}T00:00:00Z`)
  day.setUTCDate(day.getUTCDate() + days)
  return day.toISOString().slice(0, 10)
}

function periodText(t: Texts, { from, to }: Question, today: string) {
  if (!from) return t.upTo(formatDate(t, to))
  if (from !== to) return t.between(formatDate(t, from), formatDate(t, to))
  if (from === today) return t.today(formatDate(t, from))
  if (from === shiftDay(today, -1)) return t.yesterday(formatDate(t, from))
  return t.onDate(formatDate(t, from))
}

/** Primeira linha: período e filtros, para a pessoa conferir o que foi lido. */
function heading(
  t: Texts,
  question: Question,
  today: string,
  accounts: string[],
) {
  return [
    `📊 ${periodText(t, question, today)}`,
    ...(question.category ? [question.category] : []),
    ...(question.search ? [`“${question.search}”`] : []),
    ...(accounts.length ? [accounts.join(', ').slice(0, 120)] : []),
  ].join(' • ')
}

export type CategoryTotal = {
  type: string
  name: string
  amount: number
  count: number
}

export function summaryReply(
  t: Texts,
  question: Question,
  today: string,
  rows: CategoryTotal[],
  money: Money,
  accounts: string[] = [],
) {
  const title = heading(t, question, today, accounts)
  const { direction } = question
  if (!rows.length) return `${title}\n${t.nothingFound[direction]}`

  const totalOf = (type: string) => {
    const matching = rows.filter((row) => row.type === type)
    return {
      amount: matching.reduce((sum, row) => sum + row.amount, 0),
      count: matching.reduce((sum, row) => sum + row.count, 0),
    }
  }
  const spent = totalOf('expanse')
  const received = totalOf('income')
  // o período pode ser futuro, com parcelas que ainda vão vencer
  const future = question.from !== null && question.from > today
  const lines = [title]
  if (direction !== 'income')
    lines.push(
      `${future ? t.expectedExpenses : t.spent} *${money(spent.amount)}* (${t.entries(spent.count)})`,
    )
  if (direction !== 'expanse')
    lines.push(
      `${future ? t.expectedIncome : t.received} *${money(received.amount)}* (${t.entries(received.count)})`,
    )
  if (direction === 'both')
    lines.push(`${t.difference} *${money(received.amount - spent.amount)}*`)

  // o detalhe por categoria só ajuda quando há mais de uma
  const detailed = direction === 'income' ? 'income' : 'expanse'
  const categories = rows
    .filter((row) => row.type === detailed)
    .sort((a, b) => b.amount - a.amount)
  if (categories.length > 1) {
    const rest = categories.slice(MAX_CATEGORIES)
    lines.push(
      '',
      detailed === 'income' ? t.incomeBy : t.expensesBy,
      ...categories
        .slice(0, MAX_CATEGORIES)
        .map((row) => `• ${row.name.slice(0, 60)}: ${money(row.amount)}`),
    )
    if (rest.length)
      lines.push(
        `• ${t.otherCategories}: ${money(rest.reduce((sum, row) => sum + row.amount, 0))}`,
      )
  }
  return lines.join('\n')
}

export type ListedTransaction = {
  type: string
  description: string
  category: string
  amount: number
  /** AAAA-MM-DD */
  date: string
}

/** `rows` são os mais recentes; `total` conta todos os que combinam. */
export function listReply(
  t: Texts,
  question: Question,
  today: string,
  rows: ListedTransaction[],
  total: number,
  money: Money,
  accounts: string[] = [],
) {
  const title = heading(t, question, today, accounts)
  if (!rows.length) return `${title}\n${t.nothingFound[question.direction]}`
  return [
    title,
    ...rows
      .slice(0, LIST_LIMIT)
      .map(
        (row) =>
          `• ${formatShortDate(t, row.date)} ${(row.description || row.category).slice(0, 60)}: ${row.type === 'income' ? '+' : '-'}${money(row.amount)}`,
      ),
    ...(total > LIST_LIMIT ? ['', t.latestOf(LIST_LIMIT, total)] : []),
  ].join('\n')
}

export type ProductInfo = {
  title: string
  description: string | null
  price: number
  currency: string
  merchant: string | null
  /** AAAA-MM-DD */
  boughtAt: string | null
  warrantyUntil: string | null
  photos: number
}
const MAX_PRODUCTS = 5

/** Produtos comprados que combinam com a pergunta, do mais novo ao mais antigo. */
export function productReply(
  t: Texts,
  today: string,
  products: ProductInfo[],
  money: Money,
) {
  if (!products.length) return t.product.notFound
  const shown = products.slice(0, MAX_PRODUCTS)
  const rest = products.length - shown.length
  return [
    ...shown.map((product) => {
      const price = money(product.price, product.currency)
      const warranty = product.warrantyUntil
      return [
        `🛍️ *${product.title.slice(0, 80)}*`,
        ...(product.description
          ? // de vários, só o essencial cabe na mensagem
            [product.description.slice(0, shown.length > 1 ? 60 : 300)]
          : []),
        [
          product.boughtAt
            ? t.amountOn(price, formatDate(t, product.boughtAt))
            : price,
          ...(product.merchant ? [product.merchant.slice(0, 50)] : []),
        ].join(' • '),
        !warranty
          ? t.product.noWarranty
          : warranty >= today
            ? t.product.warrantyUntil(formatDate(t, warranty))
            : t.product.warrantyEnded(formatDate(t, warranty)),
        t.product.photos(product.photos),
      ].join('\n')
    }),
    ...(rest > 0 ? [t.product.others(rest)] : []),
  ].join('\n\n')
}

export type AccountBalance = {
  name: string
  balance: number
  currency: string
  isCard: boolean
}

export function balanceReply(
  t: Texts,
  accounts: AccountBalance[],
  money: Money,
) {
  if (!accounts.length) return t.noAccounts
  const rest = accounts.length - MAX_ACCOUNTS
  return [
    t.balanceTitle,
    ...accounts
      .slice(0, MAX_ACCOUNTS)
      .map(
        (account) =>
          `• ${account.name.slice(0, 50)}${account.isCard ? ` ${t.cardMark}` : ''}: ${money(account.balance, account.currency)}`,
      ),
    ...(rest > 0 ? [t.otherAccounts(rest)] : []),
  ].join('\n')
}
