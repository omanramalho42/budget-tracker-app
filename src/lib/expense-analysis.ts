// Análise das despesas usada pelo assistente de economia.
// Tudo aqui é cálculo puro sobre as transações: a IA só recebe o resumo.

export type AnalysisTransaction = {
  amount: number
  type: string
  date: Date
  description: string
  isRecurring: boolean
  recurrenceInterval?: 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY' | null
  category: { name: string; icon: string }
}

export type AnalysisGoal = {
  name: string
  icon: string
  remaining: number
  monthlyNeeded: number | null
}

export type SpendingTip = {
  id: string
  icon: string
  title: string
  description: string
  // economia mensal estimada, quando dá para estimar com segurança
  monthlySaving: number | null
  severity: 'high' | 'medium' | 'low'
}

export type CategorySummary = {
  name: string
  icon: string
  monthlyAverage: number
  lastMonth: number
  currentMonth: number
  share: number
  // variação do último mês fechado contra a média dos anteriores (%)
  change: number | null
  // parte da categoria que vem de gastos fixos (0 a 1)
  fixedShare: number
}

export type RecurringExpense = {
  description: string
  icon: string
  category: string
  monthlyAmount: number
  occurrences: number
}

// Quantos meses fechados entram na média
export const ANALYSIS_MONTHS = 3

type MonthKey = string

function monthKey(date: Date): MonthKey {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`
}

function round(value: number) {
  return Math.round(value * 100) / 100
}

function normalize(text: string) {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\d+\/\d+/g, '') // parcelas "3/10"
    .replace(/[^a-z\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

// compra parcelada "(1/2)" tem fim: repetir não a torna um gasto fixo
function isInstallment(t: AnalysisTransaction) {
  return /\(\d+\/\d+\)\s*$/.test(t.description)
}

// Primeiro dia (UTC) do mês `offset` meses antes do mês de `now`
export function analysisStart(now: Date, months = ANALYSIS_MONTHS) {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - months, 1))
}

export function analyzeSpending(
  transactions: AnalysisTransaction[],
  goals: AnalysisGoal[],
  options: { now?: Date; formatter?: Intl.NumberFormat } = {},
) {
  const now = options.now ?? new Date()
  const formatter =
    options.formatter ??
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

  const closedMonths: MonthKey[] = []
  for (let i = ANALYSIS_MONTHS; i >= 1; i--) {
    closedMonths.push(
      monthKey(
        new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1)),
      ),
    )
  }
  const lastMonth = closedMonths[closedMonths.length - 1]
  const currentMonth = monthKey(now)

  const months = new Map<MonthKey, { income: number; expense: number }>()
  for (const key of [...closedMonths, currentMonth]) {
    months.set(key, { income: 0, expense: 0 })
  }

  const categories = new Map<
    string,
    { icon: string; byMonth: Map<MonthKey, number>; fixed: number; all: number }
  >()
  const expenses = transactions.filter((t) => t.type === 'expanse')
  const closedExpenses = expenses.filter((item) => closedMonths.includes(monthKey(item.date)))
  const expenseMonths = new Set(closedExpenses.map((item) => monthKey(item.date))).size
  const hasSavingsHistory = closedExpenses.length >= 5 && expenseMonths >= 2

  const { recurring, recurringKeys, recurringTotal } = detectRecurring(
    expenses,
    closedMonths,
    currentMonth,
  )
  const isFixed = (t: AnalysisTransaction) =>
    t.isRecurring ||
    (!isInstallment(t) && recurringKeys.has(normalize(t.description)))
  let currentFixed = 0

  for (const t of transactions) {
    const key = monthKey(t.date)
    const month = months.get(key)
    if (!month) continue
    if (t.type === 'income') month.income += t.amount
    if (t.type === 'expanse') {
      month.expense += t.amount
      const name = t.category.name
      const category = categories.get(name) ?? {
        icon: t.category.icon,
        byMonth: new Map(),
        fixed: 0,
        all: 0,
      }
      category.byMonth.set(key, (category.byMonth.get(key) ?? 0) + t.amount)
      category.all += t.amount
      if (isFixed(t)) {
        category.fixed += t.amount
        if (key === currentMonth) currentFixed += t.amount
      }
      categories.set(name, category)
    }
  }

  // só conta meses que têm algum registro, para quem começou a usar agora
  const monthsWithData = closedMonths.filter((key) => {
    const m = months.get(key)!
    return m.income > 0 || m.expense > 0
  })
  const divisor = Math.max(1, monthsWithData.length)

  const avgIncome = round(
    monthsWithData.reduce((s, k) => s + months.get(k)!.income, 0) / divisor,
  )
  const avgExpense = round(
    monthsWithData.reduce((s, k) => s + months.get(k)!.expense, 0) / divisor,
  )
  const avgSurplus = round(avgIncome - avgExpense)
  const savingsRate = avgIncome > 0 ? (avgSurplus / avgIncome) * 100 : null

  const categorySummaries: CategorySummary[] = Array.from(categories.entries())
    .map(([name, { icon, byMonth, fixed, all }]) => {
      const total = monthsWithData.reduce(
        (s, k) => s + (byMonth.get(k) ?? 0),
        0,
      )
      const previous = monthsWithData.filter((k) => k !== lastMonth)
      const previousAvg = previous.length
        ? previous.reduce((s, k) => s + (byMonth.get(k) ?? 0), 0) /
          previous.length
        : 0
      const last = byMonth.get(lastMonth) ?? 0
      return {
        name,
        icon,
        monthlyAverage: round(total / divisor),
        lastMonth: round(last),
        currentMonth: round(byMonth.get(currentMonth) ?? 0),
        share: avgExpense > 0 ? (total / divisor / avgExpense) * 100 : 0,
        change:
          previousAvg > 0 && monthsWithData.includes(lastMonth)
            ? ((last - previousAvg) / previousAvg) * 100
            : null,
        fixedShare: all > 0 ? fixed / all : 0,
      }
    })
    .filter((c) => c.monthlyAverage > 0 || c.currentMonth > 0)
    .sort((a, b) => b.monthlyAverage - a.monthlyAverage)

  // compras pequenas e frequentes (o famoso "cafezinho")
  const smallLimit = Math.max(30, avgExpense * 0.02)
  const small = expenses.filter(
    (t) =>
      t.amount <= smallLimit &&
      !isFixed(t) &&
      monthsWithData.includes(monthKey(t.date)),
  )
  // por categoria, para não somar a mesma economia em duas dicas
  const smallByCategory = new Map<string, { total: number; count: number }>()
  for (const t of small) {
    const entry = smallByCategory.get(t.category.name) ?? { total: 0, count: 0 }
    entry.total += t.amount
    entry.count += 1
    smallByCategory.set(t.category.name, entry)
  }
  const smallMonthly = round(small.reduce((s, t) => s + t.amount, 0) / divisor)
  const smallCount = Math.round(small.length / divisor)

  const goalsMonthlyNeeded = round(
    goals.reduce((s, g) => s + (g.monthlyNeeded ?? 0), 0),
  )

  const current = months.get(currentMonth)!
  const tips = buildTips({
    avgIncome,
    avgExpense,
    avgSurplus,
    savingsRate,
    categories: categorySummaries,
    recurring,
    recurringTotal,
    smallByCategory,
    divisor,
    smallLimit,
    goals,
    goalsMonthlyNeeded,
    currentExpense: current.expense,
    currentFixed,
    now,
    hasData: monthsWithData.length > 0,
    hasCurrentData: current.income > 0 || current.expense > 0,
    fmt: (value: number) => formatter.format(value),
  })

  return {
    generatedAt: now.toISOString(),
    monthsAnalyzed: monthsWithData.length,
    months: [...closedMonths, currentMonth].map((key) => ({
      month: key,
      income: round(months.get(key)!.income),
      expense: round(months.get(key)!.expense),
      isCurrent: key === currentMonth,
    })),
    avgIncome,
    avgExpense,
    avgSurplus,
    savingsRate: savingsRate === null ? null : round(savingsRate),
    categories: categorySummaries,
    recurring,
    recurringTotal,
    smallPurchases: {
      monthly: smallMonthly,
      count: smallCount,
      limit: round(smallLimit),
    },
    goalsMonthlyNeeded,
    tips: hasSavingsHistory ? tips : [],
    hasSavingsHistory,
    closedExpenseCount: closedExpenses.length,
    closedExpenseMonths: expenseMonths,
    potentialMonthlySaving: round(
      hasSavingsHistory ? tips.reduce((s, t) => s + (t.monthlySaving ?? 0), 0) : 0,
    ),
  }
}

export type SpendingAnalysis = ReturnType<typeof analyzeSpending>

// Uma despesa é recorrente se está marcada assim ou se a mesma descrição
// aparece em pelo menos dois meses diferentes com valor parecido.
function detectRecurring(
  expenses: AnalysisTransaction[],
  closedMonths: MonthKey[],
  currentMonth: MonthKey,
): {
  recurring: RecurringExpense[]
  recurringKeys: Set<string>
  recurringTotal: number
} {
  const groups = new Map<
    string,
    {
      description: string
      icon: string
      category: string
      items: AnalysisTransaction[]
    }
  >()
  for (const t of expenses) {
    if (!t.isRecurring && isInstallment(t)) continue
    const key = normalize(t.description)
    if (key.length < 3) continue
    const group = groups.get(key) ?? {
      description: t.description.trim(),
      icon: t.category.icon,
      category: t.category.name,
      items: [],
    }
    group.items.push(t)
    groups.set(key, group)
  }

  const valid = new Set([...closedMonths, currentMonth])
  const result: RecurringExpense[] = []
  const recurringKeys = new Set<string>()
  for (const [key, { description, icon, category, items }] of Array.from(
    groups.entries(),
  )) {
    const inWindow = items.filter((t) => valid.has(monthKey(t.date)))
    if (!inWindow.length) continue
    const distinctMonths = new Set(inWindow.map((t) => monthKey(t.date)))
    const flagged = inWindow.some((t) => t.isRecurring)
    const amounts = inWindow.map((t) => t.amount)
    const avg = amounts.reduce((s, a) => s + a, 0) / amounts.length
    const stable = amounts.every((a) => Math.abs(a - avg) <= avg * 0.15)
    // várias compras no mesmo mês (mercado, uber) não são assinatura
    const perMonth = inWindow.length / distinctMonths.size
    if (flagged || (distinctMonths.size >= 2 && stable && perMonth <= 1.5)) {
      recurringKeys.add(key)
      // separa por frequência informada e converte cada série para o valor
      // equivalente por mês; sem frequência, usa a média por mês observada
      const series = new Map<string, number[]>()
      for (const t of inWindow) {
        const k = t.recurrenceInterval ?? 'NONE'
        series.set(k, [...(series.get(k) ?? []), t.amount])
      }
      let monthlyAmount = 0
      for (const [k, values] of Array.from(series.entries())) {
        const seriesAvg = values.reduce((sum, v) => sum + v, 0) / values.length
        monthlyAmount +=
          k === 'NONE'
            ? (seriesAvg * values.length) / distinctMonths.size
            : seriesAvg * MONTHLY_FACTOR[k as keyof typeof MONTHLY_FACTOR]
      }
      result.push({
        description,
        icon,
        category,
        monthlyAmount: round(monthlyAmount),
        occurrences: inWindow.length,
      })
    }
  }
  return {
    recurring: result
      .sort((a, b) => b.monthlyAmount - a.monthlyAmount)
      .slice(0, 15),
    recurringKeys,
    // o total considera todos, não só os 15 exibidos
    recurringTotal: round(result.reduce((s, r) => s + r.monthlyAmount, 0)),
  }
}

const MONTHLY_FACTOR = {
  DAILY: 30,
  WEEKLY: 52 / 12,
  MONTHLY: 1,
  YEARLY: 1 / 12,
} as const

function buildTips(data: {
  avgIncome: number
  avgExpense: number
  avgSurplus: number
  savingsRate: number | null
  categories: CategorySummary[]
  recurring: RecurringExpense[]
  recurringTotal: number
  smallByCategory: Map<string, { total: number; count: number }>
  divisor: number
  smallLimit: number
  goals: AnalysisGoal[]
  goalsMonthlyNeeded: number
  currentExpense: number
  currentFixed: number
  now: Date
  hasData: boolean
  hasCurrentData: boolean
  fmt: (value: number) => string
}): SpendingTip[] {
  const { fmt } = data
  const tips: SpendingTip[] = []
  const pct = (n: number) => `${Math.round(n)}%`

  if (!data.hasData && data.hasCurrentData) {
    tips.push({
      id: 'short-history',
      icon: '🌱',
      title: 'Ainda falta histórico para comparar',
      description:
        'Você já registrou transações neste mês. As médias e dicas aparecem quando houver pelo menos um mês completo; até lá, continue lançando seus gastos.',
      monthlySaving: null,
      severity: 'low',
    })
    return tips
  }

  if (!data.hasData) {
    tips.push({
      id: 'no-data',
      icon: '📝',
      title: 'Registre seus gastos para receber dicas',
      description:
        'Ainda não há transações nos últimos meses. Cadastre depósitos e retiradas (ou importe uma fatura) e o assistente passa a encontrar onde dá para economizar.',
      monthlySaving: null,
      severity: 'low',
    })
    return tips
  }

  if (data.avgIncome === 0) {
    tips.push({
      id: 'no-income',
      icon: '💼',
      title: 'Cadastre suas receitas',
      description:
        'Sem os depósitos registrados não dá para saber quanto sobra no mês. Lance o salário e outras entradas para o assistente calcular sua taxa de poupança.',
      monthlySaving: null,
      severity: 'medium',
    })
  } else if (data.avgSurplus < 0) {
    tips.push({
      id: 'negative',
      icon: '🚨',
      title: 'Você está gastando mais do que ganha',
      description: `Em média as retiradas superam os depósitos em ${fmt(-data.avgSurplus)} por mês. Comece pelos cortes abaixo até o saldo voltar a ficar positivo.`,
      monthlySaving: null,
      severity: 'high',
    })
  } else if (data.savingsRate !== null && data.savingsRate < 20) {
    const target = data.avgIncome * 0.2
    tips.push({
      id: 'savings-rate',
      icon: '🎯',
      title: `Você guarda ${pct(data.savingsRate)} da renda`,
      description: `A regra 50/30/20 sugere guardar 20%. Para isso faltam ${fmt(target - data.avgSurplus)} por mês. Separe esse valor no cofrinho logo que o salário cair, antes de gastar.`,
      monthlySaving: null,
      severity: data.savingsRate < 10 ? 'high' : 'medium',
    })
  } else if (data.savingsRate !== null) {
    tips.push({
      id: 'savings-good',
      icon: '🏆',
      title: `Ótimo: você guarda ${pct(data.savingsRate)} da renda`,
      description: `Sobram em média ${fmt(data.avgSurplus)} por mês. Coloque esse valor para render em um objetivo do cofrinho para ele não se perder em gastos pequenos.`,
      monthlySaving: null,
      severity: 'low',
    })
  }

  // categorias que cresceram muito no último mês
  for (const c of data.categories) {
    if (c.change === null || c.change < 25) continue
    const previousAvg = c.lastMonth / (1 + c.change / 100)
    const extra = c.lastMonth - previousAvg
    if (extra < Math.max(50, data.avgExpense * 0.03)) continue
    tips.push({
      id: `growth-${c.name}`,
      icon: c.icon || '📈',
      title: `${c.name} subiu ${pct(c.change)} no último mês`,
      description: `Foram ${fmt(c.lastMonth)} contra uma média de ${fmt(previousAvg)} nos meses anteriores. Voltar ao patamar de antes economiza cerca de ${fmt(extra)} por mês.`,
      monthlySaving: round(extra),
      severity: c.change >= 50 ? 'high' : 'medium',
    })
    if (tips.filter((t) => t.id.startsWith('growth-')).length >= 3) break
  }

  // a categoria que mais pesa
  // a categoria variável que mais pesa (aluguel e contas fixas não entram)
  const top = data.categories.find((c) => c.fixedShare < 0.7)
  if (
    top &&
    top.share >= 25 &&
    !tips.some((t) => t.id === `growth-${top.name}`)
  ) {
    const cut = top.monthlyAverage * 0.1
    tips.push({
      id: `top-${top.name}`,
      icon: top.icon || '🥇',
      title: `${top.name} é ${pct(top.share)} dos seus gastos`,
      description: `Você gasta em média ${fmt(top.monthlyAverage)} por mês aqui. Um corte de 10% (defina um teto semanal, compare preços e evite compras por impulso) libera ${fmt(cut)} por mês.`,
      monthlySaving: round(cut),
      severity: 'medium',
    })
  }

  if (data.recurring.length) {
    const list = data.recurring
      .slice(0, 4)
      .map((r) => `${r.description} (${fmt(r.monthlyAmount)})`)
      .join(', ')
    tips.push({
      id: 'recurring',
      icon: '🔁',
      title: `${fmt(data.recurringTotal)} por mês em gastos fixos`,
      description: `Encontrei ${data.recurring.length} gasto(s) que se repetem: ${list}. Revise assinaturas que você pouco usa e renegocie planos de celular, internet e seguro.`,
      monthlySaving: null,
      severity:
        data.avgIncome > 0 && data.recurringTotal > data.avgIncome * 0.4
          ? 'high'
          : 'low',
    })
  }

  // ignora categorias que já têm uma dica com economia estimada
  const covered = new Set(
    data.categories
      .filter((c) =>
        tips.some(
          (t) => t.id === `growth-${c.name}` || t.id === `top-${c.name}`,
        ),
      )
      .map((c) => c.name),
  )
  let smallTotal = 0
  let smallTotalCount = 0
  for (const [name, entry] of Array.from(data.smallByCategory.entries())) {
    if (covered.has(name)) continue
    smallTotal += entry.total
    smallTotalCount += entry.count
  }
  const smallMonthly = smallTotal / data.divisor
  const smallCount = Math.round(smallTotalCount / data.divisor)
  if (smallCount >= 8 && smallMonthly >= 100) {
    const cut = smallMonthly * 0.5
    tips.push({
      id: 'small',
      icon: '☕',
      title: 'Pequenas compras somam bastante',
      description: `São cerca de ${smallCount} compras de até ${fmt(data.smallLimit)} por mês, que juntas dão ${fmt(smallMonthly)}. Cortar metade delas guarda ${fmt(cut)} por mês.`,
      monthlySaving: round(cut),
      severity: 'medium',
    })
  }

  // ritmo do mês atual contra a média
  const day = data.now.getUTCDate()
  const daysInMonth = new Date(
    Date.UTC(data.now.getUTCFullYear(), data.now.getUTCMonth() + 1, 0),
  ).getUTCDate()
  if (day >= 7 && data.avgExpense > 0) {
    // contas fixas já pagas não se repetem no mês: só o variável é projetado
    const variable = data.currentExpense - data.currentFixed
    const projected = data.currentFixed + (variable / day) * daysInMonth
    if (projected > data.avgExpense * 1.15) {
      tips.push({
        id: 'pace',
        icon: '⏱️',
        title: 'Este mês está acima do normal',
        description: `No ritmo atual você deve fechar o mês com ${fmt(projected)} em retiradas, ${pct((projected / data.avgExpense - 1) * 100)} acima da média. Segure os gastos não essenciais até o fim do mês.`,
        monthlySaving: null,
        severity: 'medium',
      })
    }
  }

  if (data.goals.length) {
    if (
      data.goalsMonthlyNeeded > 0 &&
      data.goalsMonthlyNeeded > data.avgSurplus
    ) {
      tips.push({
        id: 'goals-gap',
        icon: '🐷',
        title: 'Seus objetivos pedem mais do que sobra',
        description: `Para cumprir os prazos do cofrinho é preciso guardar ${fmt(data.goalsMonthlyNeeded)} por mês, mas hoje sobram ${fmt(Math.max(0, data.avgSurplus))}. Aplique as economias acima nos objetivos ou estenda os prazos.`,
        monthlySaving: null,
        severity: 'high',
      })
    } else if (data.goalsMonthlyNeeded > 0) {
      tips.push({
        id: 'goals-ok',
        icon: '🐷',
        title: 'Dá para cumprir seus objetivos',
        description: `Guardando ${fmt(data.goalsMonthlyNeeded)} por mês no cofrinho você chega em todas as metas no prazo. Faça o depósito no dia do pagamento.`,
        monthlySaving: null,
        severity: 'low',
      })
    }
  } else if (data.avgSurplus > 0) {
    tips.push({
      id: 'goals-none',
      icon: '🐷',
      title: 'Crie um objetivo no cofrinho',
      description:
        'Ter um objetivo (reserva de emergência, viagem, um bem) ajuda a guardar dinheiro com constância. Comece pela reserva de emergência: de 3 a 6 meses dos seus gastos.',
      monthlySaving: null,
      severity: 'low',
    })
  }

  const order = { high: 0, medium: 1, low: 2 }
  return tips.sort((a, b) => order[a.severity] - order[b.severity])
}
