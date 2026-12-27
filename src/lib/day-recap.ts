// O dia de uma pessoa em números, para a conversa por telefone. Sem rede nem banco,
// para poder ser testado.
import {
  daysUntil,
  formatDay,
  formatMoney,
  parseDay,
  remainingAmount,
  REMINDER_TIME_ZONE,
  todayIn,
} from '@/lib/reminders'

/** Dias anteriores usados na comparação. */
export const HISTORY_DAYS = 30
/** Com menos dias com gastos do que isso, a média não diz nada. */
const MIN_DAYS = 5
const MAX_ENTRIES = 8
const DAY_MS = 86_400_000

type Entry = {
  type: string
  amount: number
  date: Date
  description: string
  category: { name: string }
  account: { currency: string } | null
}

/** Dia do lançamento. Importações gravam só a data, em meia-noite UTC. */
const dayOf = ({ date }: Entry) =>
  date.getTime() % DAY_MS === 0
    ? date.toISOString().slice(0, 10)
    : todayIn(REMINDER_TIME_ZONE, date)

const sum = (entries: Entry[]) =>
  entries.reduce((total, { amount }) => total + amount, 0)

/** Nulo se não há lançamento hoje. A comparação usa só a moeda principal. */
export function dayRecap(entries: Entry[], today: string, currency: string) {
  const currencyOf = (entry: Entry) => entry.account?.currency || currency
  const money = (amount: number, of = currency) => formatMoney(amount, of)
  const todays = entries
    .filter((entry) => dayOf(entry) === today)
    .sort((a, b) => b.amount - a.amount)
  if (!todays.length) return null

  const totals = (type: string) => {
    const byCurrency = new Map<string, number>()
    for (const entry of todays)
      if (entry.type === type)
        byCurrency.set(
          currencyOf(entry),
          (byCurrency.get(currencyOf(entry)) ?? 0) + entry.amount,
        )
    return Array.from(byCurrency, ([of, amount]) => money(amount, of))
  }

  return {
    quantidade: todays.length,
    total_gasto: totals('expanse'),
    total_recebido: totals('income'),
    maiores_lancamentos: todays.slice(0, MAX_ENTRIES).map((entry) => ({
      tipo: entry.type === 'income' ? 'entrada' : 'gasto',
      descricao: entry.description.slice(0, 80),
      categoria: entry.category.name.slice(0, 40),
      valor: money(entry.amount, currencyOf(entry)),
    })),
    historico: history(),
  }

  function history() {
    const start = new Date(parseDay(today).getTime() - HISTORY_DAYS * DAY_MS)
      .toISOString()
      .slice(0, 10)
    const spent = entries.filter(
      (entry) => entry.type === 'expanse' && currencyOf(entry) === currency,
    )
    const past = spent.filter(
      (entry) => dayOf(entry) >= start && dayOf(entry) < today,
    )
    const days = new Set(past.map(dayOf)).size
    if (days < MIN_DAYS) return null
    const now = spent.filter((entry) => dayOf(entry) === today)
    const average = sum(past) / days
    const top = now.length
      ? Array.from(new Set(now.map(({ category }) => category.name)))
          .map((name) => {
            const of = (list: Entry[]) =>
              list.filter(({ category }) => category.name === name)
            const before = of(past)
            const pastDays = new Set(before.map(dayOf)).size
            return {
              categoria: name.slice(0, 40),
              hoje: sum(of(now)),
              media: pastDays ? sum(before) / pastDays : null,
              dias: pastDays,
            }
          })
          .sort((a, b) => b.hoje - a.hoje)[0]
      : null
    return {
      periodo: `os ${HISTORY_DAYS} dias antes de hoje`,
      dias_com_gastos: days,
      media_por_dia_com_gastos: money(average),
      gasto_de_hoje: money(sum(now)),
      hoje_comparado_com_a_media: compare(sum(now), average),
      maior_categoria_de_hoje: top && {
        categoria: top.categoria,
        hoje: money(top.hoje),
        dias_com_essa_categoria: top.dias,
        media_nesses_dias: top.media === null ? null : money(top.media),
        hoje_comparado_com_a_media:
          top.media === null ? null : compare(top.hoje, top.media),
      },
    }
  }
}

/** A conta sai pronta: o modelo de voz não precisa calcular. */
function compare(value: number, average: number) {
  if (!average) return null
  const percent = Math.round((value / average - 1) * 100)
  return Math.abs(percent) < 5
    ? 'na média'
    : `${Math.abs(percent)}% ${percent > 0 ? 'acima' : 'abaixo'} da média`
}

type Reminder = {
  kind: string
  title: string
  amount: number
  paidAmount: number
  currency: string
  dueDate: Date
}

/** Até quantos dias antes do vencimento vale lembrar na conversa. */
const AHEAD = { receivable: 1, payable: 7 }
/** Um atraso mais antigo que isso não é novidade para ninguém. */
const MAX_LATE = 30
const MAX_REMINDERS = 5

/** O que está atrasado ou vence logo, do mais antigo ao mais distante. */
export function dayAhead(reminders: Reminder[], today: string) {
  const list = (kind: keyof typeof AHEAD) => {
    const open = reminders
      .filter((reminder) => reminder.kind === kind)
      .map((reminder) => ({
        ...reminder,
        days: daysUntil(reminder.dueDate, parseDay(today)),
      }))
      .sort((a, b) => a.days - b.days)
    const near = open.filter(
      ({ days }) => days >= -MAX_LATE && days <= AHEAD[kind],
    )
    const item = (reminder: (typeof open)[number]) => ({
      nome: reminder.title.slice(0, 80),
      valor: formatMoney(remainingAmount(reminder), reminder.currency),
      vencimento: formatDay(reminder.dueDate),
      quando: when(reminder.days),
    })
    const summary = (items: typeof open) => ({
      quantidade: items.length,
      destaques: items.slice(0, 2).map(item),
    })
    return {
      atrasados: summary(open.filter(({ days }) => days < 0)),
      hoje: summary(open.filter(({ days }) => days === 0)),
      amanha: summary(open.filter(({ days }) => days === 1)),
      itens: near.slice(0, MAX_REMINDERS).map(item),
      outros_no_app: Math.max(0, near.length - MAX_REMINDERS),
    }
  }
  return { a_receber: list('receivable'), a_pagar: list('payable') }
}

function when(days: number) {
  if (days === 0) return 'hoje'
  if (days === 1) return 'amanhã'
  if (days > 0) return `em ${days} dias`
  return days === -1 ? 'venceu ontem' : `venceu há ${-days} dias`
}

export type DayContext = {
  hoje: string
  lancamentos_de_hoje: DayRecap | null
} & ReturnType<typeof dayAhead>

export type DayRecap = NonNullable<ReturnType<typeof dayRecap>>
