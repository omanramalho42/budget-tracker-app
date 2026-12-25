/** Dia no formato AAAA-MM-DD, já no fuso da pessoa. */
export type Day = string

export const toDay = (date: Date, timeZone = 'UTC'): Day =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)

export const fromDay = (day: Day) => new Date(`${day}T00:00:00Z`)

export function shiftDay(day: Day, amount: number): Day {
  const date = fromDay(day)
  date.setUTCDate(date.getUTCDate() + amount)
  return date.toISOString().slice(0, 10)
}

/** Dias desde a segunda-feira: 0 na segunda, 6 no domingo. */
export const weekday = (day: Day) => (fromDay(day).getUTCDay() + 6) % 7

/**
 * Sequência de dias com transação criada. A de ontem continua valendo até o fim
 * de hoje, porque ainda dá tempo de registrar.
 */
export function streakOf(recorded: Iterable<Day>, today: Day) {
  const days = new Set(recorded)
  const recordedToday = days.has(today)
  let current = 0
  let cursor = recordedToday ? today : shiftDay(today, -1)
  while (days.has(cursor)) {
    current++
    cursor = shiftDay(cursor, -1)
  }
  let best = 0
  for (const day of Array.from(days)) {
    // conta só a partir do primeiro dia de cada sequência
    if (days.has(shiftDay(day, -1))) continue
    let length = 1
    while (days.has(shiftDay(day, length))) length++
    best = Math.max(best, length)
  }
  return { current, best, recordedToday }
}

/** O que a pessoa já fez, na unidade de cada grupo de conquistas. */
export type Facts = {
  /** maior sequência de dias com transação */
  streak: number
  records: number
  /** dias em que o app foi usado */
  access: number
  categories: number
  deposits: number
  /** objetivos do cofrinho cumpridos */
  goals: number
  /** meses fechados em que entrou mais do que saiu */
  blue: number
  /** meses fechados dentro de um teto de gastos */
  cap: number
  invoices: number
  /** tipos de transação já usados: entrada e gasto */
  flows: number
  /** notas lidas por foto e faturas importadas */
  scans: number
  /** tetos e outros assistentes criados */
  limits: number
  /** buscas e listas de compras em Economizar */
  searches: number
  /** conversas com o Monny */
  chats: number
  /** canais de aviso ligados */
  alerts: number
  /** contas em "A pagar" */
  bills: number
  /** combinados em "Me devem" */
  loans: number
  /** combinados com ligação do Monny */
  calls: number
  /** passos feitos da trilha, sem os do Deluxe */
  trail: number
}

const TARGETS = {
  streak: [3, 7, 30, 100],
  records: [1, 50, 500],
  access: [7, 30, 100],
  categories: [5, 15],
  deposits: [1],
  goals: [1, 3],
  blue: [1],
  cap: [1],
  invoices: [1],
  flows: [2],
  scans: [1],
  limits: [1],
  searches: [1],
  chats: [1],
  alerts: [1],
  bills: [1],
  loans: [1],
  calls: [1],
  trail: [8],
} as const satisfies Record<keyof Facts, readonly number[]>

export type AchievementGroup = keyof typeof TARGETS
export type AchievementKey = {
  [Group in AchievementGroup]: `${Group}_${(typeof TARGETS)[Group][number]}`
}[AchievementGroup]

export const ACHIEVEMENTS = Object.entries(TARGETS).flatMap(
  ([group, targets]) =>
    targets.map((target) => ({
      key: `${group}_${target}` as AchievementKey,
      group: group as AchievementGroup,
      target: target as number,
    })),
)

/** Onde cada conquista é feita no app. */
export const ACHIEVEMENT_PLACES: Record<AchievementGroup, string> = {
  streak: '/',
  records: '/',
  access: '/',
  categories: '/manage',
  deposits: '/cofrinho',
  goals: '/cofrinho',
  blue: '/',
  cap: '/assistente',
  invoices: '/',
  flows: '/',
  scans: '/',
  limits: '/assistente#meus-assistentes',
  searches: '/economizar',
  chats: '/assistente/conversa',
  alerts: '/configuracoes#notificacoes',
  bills: '/assistente#lembretes',
  loans: '/assistente?lembretes=receivable#lembretes',
  calls: '/assistente?lembretes=receivable#lembretes',
  trail: '/primeiros-passos',
}

export const isAchievementKey = (key: string): key is AchievementKey =>
  ACHIEVEMENTS.some((item) => item.key === key)

export const reached = (facts: Facts) =>
  ACHIEVEMENTS.filter(({ group, target }) => facts[group] >= target).map(
    ({ key }) => key,
  )

/** O fogo do Monny cresce com a sequência, até o sétimo dia. */
export const FIRE_LEVELS = 7
export const fireLevel = (streak: number) => Math.min(streak, FIRE_LEVELS)

/** Parte do que entrou que precisa sobrar para chegar aos níveis 2 a 6. */
const MONEY_STEPS = [-0.1, 0, 0.1, 0.25, 0.5]
export const MONEY_LEVELS = [1, 2, 3, 4, 5, 6] as const
export type MoneyLevel = (typeof MONEY_LEVELS)[number]

/**
 * Nível de dinheiro do mês, do Monny sem um tostão ao milionário. Compara o
 * saldo com o que entrou, para valer igual em qualquer renda e moeda. Sem
 * nenhum valor no mês, não há nível.
 */
export function moneyLevel(income: number, expense: number) {
  if (!income && !expense) return null
  const balance = income - expense
  // só com saídas, não há parte que sobre
  const share = income > 0 ? balance / income : null
  const passed =
    share === null ? 0 : MONEY_STEPS.filter((step) => share >= step).length
  const next = MONEY_STEPS[passed]
  return {
    level: MONEY_LEVELS[passed],
    share,
    /** quanto falta de saldo para o próximo nível */
    missing:
      share === null || next === undefined ? null : next * income - balance,
  }
}
