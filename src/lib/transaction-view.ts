// Ordem e gráficos da tela de transações. É cálculo puro, para poder ser testado.

/**
 * Mantém a ordem que a pessoa está vendo quando os dados mudam. O que é novo
 * vem antes, na ordem em que chegou.
 */
export function keepOrder<T extends { id: string }>(
  rows: T[],
  shown: string[],
) {
  const position = new Map(shown.map((id, index) => [id, index]))
  return [...rows].sort(
    (a, b) => (position.get(a.id) ?? -1) - (position.get(b.id) ?? -1),
  )
}

export type ChartRow = {
  type: string
  amount: number
  date: Date | string
  isActive: boolean
  category: { id: string; name: string; icon: string } | null
}

export type Step = 'day' | 'week' | 'month'
/** `from` e `to` em AAAA-MM-DD, com os dois dias incluídos. */
export type FlowPoint = {
  from: string
  to: string
  income: number
  expense: number
}

const DAY_MS = 86_400_000
/** Acima disso as barras ficariam finas demais no celular. */
const MAX_DAYS = 31
const MAX_WEEKS = 18

const toDay = (time: number) => new Date(time).toISOString().slice(0, 10)
const time = (day: string) => Date.parse(`${day}T00:00:00Z`)
const round = (value: number) => Math.round(value * 100) / 100

/** Entradas e gastos ativos por dia, semana ou mês, conforme o período. */
export function flowOverTime(rows: ChartRow[], from: string, to: string) {
  const days = Math.round((time(to) - time(from)) / DAY_MS) + 1
  const step: Step =
    days <= MAX_DAYS ? 'day' : days <= MAX_WEEKS * 7 ? 'week' : 'month'
  const points: FlowPoint[] = []
  for (let start = from; start <= to; ) {
    const date = new Date(time(start))
    const next =
      step === 'month'
        ? Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1)
        : time(start) + (step === 'week' ? 7 : 1) * DAY_MS
    const end = toDay(next - DAY_MS)
    points.push({
      from: start,
      to: end < to ? end : to,
      income: 0,
      expense: 0,
    })
    start = toDay(next)
  }
  for (const row of rows) {
    if (!row.isActive) continue
    const day = new Date(row.date).toISOString().slice(0, 10)
    const point = points.find((each) => day >= each.from && day <= each.to)
    if (point) point[row.type === 'income' ? 'income' : 'expense'] += row.amount
  }
  return {
    step,
    points: points.map((point) => ({
      ...point,
      income: round(point.income),
      expense: round(point.expense),
    })),
  }
}

export function totalsOf(rows: ChartRow[]) {
  const sum = (income: boolean) =>
    round(
      rows.reduce(
        (total, row) =>
          row.isActive && (row.type === 'income') === income
            ? total + row.amount
            : total,
        0,
      ),
    )
  const income = sum(true)
  const expense = sum(false)
  return { income, expense, balance: round(income - expense) }
}

export type CategorySpend = {
  /** null: a soma das categorias que não couberam. */
  id: string | null
  name: string
  icon: string
  amount: number
  /** Parte do total de gastos, de 0 a 100. */
  share: number
}

/** Gastos ativos por categoria, do maior para o menor; o resto vira um só. */
export function spendByCategory(rows: ChartRow[], limit = 6): CategorySpend[] {
  const categories = new Map<string, Omit<CategorySpend, 'share'>>()
  for (const { isActive, type, category, amount } of rows) {
    if (!isActive || type === 'income' || !category) continue
    const spend = categories.get(category.id) ?? { ...category, amount: 0 }
    categories.set(category.id, { ...spend, amount: spend.amount + amount })
  }
  const all = Array.from(categories.values())
    .filter(({ amount }) => amount > 0)
    .sort((a, b) => b.amount - a.amount)
  const total = all.reduce((sum, { amount }) => sum + amount, 0)
  // uma categoria só não vira "outras"
  const shown = all.length > limit ? all.slice(0, limit - 1) : all
  const rest = all.slice(shown.length)
  if (rest.length)
    shown.push({
      id: null,
      name: '',
      icon: '',
      amount: rest.reduce((sum, { amount }) => sum + amount, 0),
    })
  return shown.map(({ id, name, icon, amount }) => ({
    id,
    name,
    icon,
    amount: round(amount),
    share: (amount / total) * 100,
  }))
}
