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

export const isAchievementKey = (key: string): key is AchievementKey =>
  ACHIEVEMENTS.some((item) => item.key === key)

export const reached = (facts: Facts) =>
  ACHIEVEMENTS.filter(({ group, target }) => facts[group] >= target).map(
    ({ key }) => key,
  )
