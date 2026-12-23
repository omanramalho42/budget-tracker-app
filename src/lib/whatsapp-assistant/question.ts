// Perguntas do dia a dia ("quanto gastei ontem?"). É cálculo puro (sem rede
// nem banco), para poder ser testado. A IA só interpreta a pergunta: os
// valores da resposta vêm sempre do banco (ver answer.ts).
import { z } from 'zod'
import { nullable, parseDocumentDate } from './document'

export const questionKinds = [
  'summary', // quanto gastou, recebeu ou sobrou, e em quê
  'list', // quais foram os lançamentos
  'balance', // saldo atual das contas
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
})

/** Campos da pergunta no formato que a IA é obrigada a seguir. */
export const questionJsonFields = {
  question: { type: 'string', enum: [...questionKinds, 'none'] },
  questionDirection: { type: 'string', enum: ['expanse', 'income', 'both'] },
  from: nullable('string', 'Primeiro dia do período, AAAA-MM-DD, ou null'),
  to: nullable('string', 'Último dia do período, AAAA-MM-DD, ou null'),
  search: nullable('string', 'Loja, pessoa ou produto perguntado, ou null'),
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
}

/** Valida a pergunta lida pela IA. Devolve null se não for uma. */
export function interpretQuestion(
  raw: unknown,
  today: string,
): Question | null {
  const parsed = QuestionSchema.safeParse(raw)
  if (!parsed.success) return null
  const { question: kind, questionDirection, issuer, ...data } = parsed.data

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
  }
}

const questionPatterns = [
  /\b(?:quanto|quantos|quantas|quais|qual|onde|em que|com que)\b.*\b(?:gast\w+|receb\w+|ganh\w+|pag(?:uei|amos)|compr\w+|sobr\w+|tenho|saldos?|despesas?|entradas?|receitas?|lancamentos?|transacoes)\b/,
  /\b(?:mostr\w+|list(?:a|ar|e)|ver|resum\w+|me (?:diz|diga|fala|fale))\b.*\b(?:gast\w+|receb\w+|saldos?|despesas?|entradas?|receitas?|lancamentos?|transacoes|compras)\b/,
  /\b(?:meus?|minhas?|ultimos|ultimas)\b.*\b(?:gastos|saldos?|despesas|entradas|receitas|lancamentos|transacoes|compras)\b/,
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

const brDate = (iso: string) => iso.split('-').reverse().join('/')

/** Dia seguinte (ou anterior) no calendário. */
export function shiftDay(iso: string, days: number) {
  const day = new Date(`${iso}T00:00:00Z`)
  day.setUTCDate(day.getUTCDate() + days)
  return day.toISOString().slice(0, 10)
}

function periodText({ from, to }: Question, today: string) {
  if (!from) return `Até ${brDate(to)}`
  if (from !== to) return `De ${brDate(from)} a ${brDate(to)}`
  if (from === today) return `Hoje (${brDate(from)})`
  if (from === shiftDay(today, -1)) return `Ontem (${brDate(from)})`
  return `Em ${brDate(from)}`
}

/** Primeira linha: período e filtros, para a pessoa conferir o que foi lido. */
function heading(question: Question, today: string, accounts: string[]) {
  return [
    `📊 ${periodText(question, today)}`,
    ...(question.category ? [question.category] : []),
    ...(question.search ? [`“${question.search}”`] : []),
    ...(accounts.length ? [accounts.join(', ').slice(0, 120)] : []),
  ].join(' • ')
}

const counted = (count: number) =>
  `${count} ${count === 1 ? 'lançamento' : 'lançamentos'}`

const nothingFound = {
  expanse: 'Não encontrei gastos registrados.',
  income: 'Não encontrei entradas registradas.',
  both: 'Não encontrei lançamentos registrados.',
}

export type CategoryTotal = {
  type: string
  name: string
  amount: number
  count: number
}

export function summaryReply(
  question: Question,
  today: string,
  rows: CategoryTotal[],
  money: Money,
  accounts: string[] = [],
) {
  const title = heading(question, today, accounts)
  const { direction } = question
  if (!rows.length) return `${title}\n${nothingFound[direction]}`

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
      `${future ? 'Gastos previstos:' : 'Você gastou'} *${money(spent.amount)}* (${counted(spent.count)})`,
    )
  if (direction !== 'expanse')
    lines.push(
      `${future ? 'Entradas previstas:' : 'Você recebeu'} *${money(received.amount)}* (${counted(received.count)})`,
    )
  if (direction === 'both')
    lines.push(`Diferença: *${money(received.amount - spent.amount)}*`)

  // o detalhe por categoria só ajuda quando há mais de uma
  const detailed = direction === 'income' ? 'income' : 'expanse'
  const categories = rows
    .filter((row) => row.type === detailed)
    .sort((a, b) => b.amount - a.amount)
  if (categories.length > 1) {
    const rest = categories.slice(MAX_CATEGORIES)
    lines.push(
      '',
      detailed === 'income' ? 'De onde veio:' : 'Onde foi mais:',
      ...categories
        .slice(0, MAX_CATEGORIES)
        .map((row) => `• ${row.name.slice(0, 60)}: ${money(row.amount)}`),
    )
    if (rest.length)
      lines.push(
        `• Outras: ${money(rest.reduce((sum, row) => sum + row.amount, 0))}`,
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
  question: Question,
  today: string,
  rows: ListedTransaction[],
  total: number,
  money: Money,
  accounts: string[] = [],
) {
  const title = heading(question, today, accounts)
  if (!rows.length) return `${title}\n${nothingFound[question.direction]}`
  return [
    title,
    ...rows
      .slice(0, LIST_LIMIT)
      .map(
        (row) =>
          `• ${brDate(row.date).slice(0, 5)} ${(row.description || row.category).slice(0, 60)}: ${row.type === 'income' ? '+' : '-'}${money(row.amount)}`,
      ),
    ...(total > LIST_LIMIT
      ? ['', `Mostrei os ${LIST_LIMIT} mais recentes de ${total}. Veja todos no app.`]
      : []),
  ].join('\n')
}

export type AccountBalance = {
  name: string
  balance: number
  currency: string
  isCard: boolean
}

export function balanceReply(accounts: AccountBalance[], money: Money) {
  if (!accounts.length)
    return 'Você ainda não tem contas cadastradas. Cadastre no app para acompanhar o saldo por aqui.'
  const rest = accounts.length - MAX_ACCOUNTS
  return [
    '🏦 Saldo atual, pelos lançamentos do app',
    ...accounts
      .slice(0, MAX_ACCOUNTS)
      .map(
        (account) =>
          `• ${account.name.slice(0, 50)}${account.isCard ? ' (cartão)' : ''}: ${money(account.balance, account.currency)}`,
      ),
    ...(rest > 0 ? [`E mais ${rest}. Veja todas no app.`] : []),
  ].join('\n')
}
