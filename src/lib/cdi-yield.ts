// Rendimento simulado do cofrinho, em % do CDI. É cálculo puro (sem rede nem
// banco). As datas são dias, em meia-noite UTC.

const DAY_MS = 86_400_000
/** Dias úteis por ano na convenção do CDI. */
const BUSINESS_DAYS = 252

const addDays = (day: Date, days: number) =>
  new Date(day.getTime() + days * DAY_MS)

/** Domingo de Páscoa (algoritmo de Meeus). */
function easter(year: number) {
  const a = year % 19
  const b = Math.floor(year / 100)
  const c = year % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const n = h + l - 7 * m + 114
  return new Date(Date.UTC(year, Math.floor(n / 31) - 1, (n % 31) + 1))
}

const FIXED_HOLIDAYS = [
  '01-01',
  '04-21',
  '05-01',
  '09-07',
  '10-12',
  '11-02',
  '11-15',
  '11-20',
  '12-25',
]

const holidaysByYear = new Map<number, Set<string>>()
function holidays(year: number) {
  const known = holidaysByYear.get(year)
  if (known) return known
  const sunday = easter(year)
  // Carnaval (segunda e terça), Sexta-feira Santa e Corpus Christi
  const moving = [-48, -47, -2, 60].map((days) =>
    addDays(sunday, days).toISOString().slice(5, 10),
  )
  const all = new Set([...FIXED_HOLIDAYS, ...moving])
  holidaysByYear.set(year, all)
  return all
}

/** Dia em que o CDI rende: nem fim de semana nem feriado nacional. */
export function isBusinessDay(day: Date) {
  const weekday = day.getUTCDay()
  return (
    weekday !== 0 &&
    weekday !== 6 &&
    !holidays(day.getUTCFullYear()).has(day.toISOString().slice(5, 10))
  )
}

/** Fator de um dia útil: 100% do CDI a 13,65% ao ano rende 0,0508%. */
export const dailyFactor = (annualRate: number, cdiPercent: number) =>
  1 + (((1 + annualRate / 100) ** (1 / BUSINESS_DAYS) - 1) * cdiPercent) / 100

export type CdiRate = { since: Date; annualRate: number }

/** Taxa em vigor no dia; antes da primeira conhecida, vale a primeira. */
function rateOn(rates: CdiRate[], day: Date) {
  let current = rates[0]
  for (const rate of rates) if (rate.since <= day) current = rate
  return current.annualRate
}

/** Percentual do CDI a partir de um dia; null quando o objetivo parou de render. */
export type YieldPeriod = { since: Date; percent: number | null }

/** A nova taxa vale de hoje em diante; trocar no mesmo dia substitui. */
export const changePercent = (
  periods: YieldPeriod[],
  percent: number | null,
  today: Date,
): YieldPeriod[] => [
  ...periods.filter(({ since }) => since < today),
  { since: today, percent },
]

function percentOn(periods: YieldPeriod[], day: Date) {
  let current: number | null = null
  for (const { since, percent } of periods) if (since <= day) current = percent
  return current ?? 0
}

/**
 * Rendimento do primeiro período até ontem, somado a `base`. Cada dia útil rende sobre o
 * que havia guardado nele, e o rendimento também rende. `movements` traz aportes
 * (positivos) e retiradas (negativas). `rates` e `periods` vêm do mais antigo para
 * o mais novo.
 */
export function simulateYield({
  movements,
  rates,
  periods,
  base,
  today,
}: {
  movements: { amount: number; day: Date }[]
  rates: CdiRate[]
  periods: YieldPeriod[]
  base: number
  today: Date
}) {
  if (!rates.length || !periods.length) return { earned: base, perDay: 0 }
  const [{ since }] = periods
  const byDay = new Map<number, number>()
  let principal = 0
  for (const { amount, day } of movements) {
    if (day <= since) principal += amount
    else byDay.set(day.getTime(), (byDay.get(day.getTime()) ?? 0) + amount)
  }
  let earned = base
  for (let day = since; day < today; day = addDays(day, 1)) {
    if (day > since) principal += byDay.get(day.getTime()) ?? 0
    if (!isBusinessDay(day)) continue
    earned +=
      Math.max(0, principal + earned) *
      (dailyFactor(rateOn(rates, day), percentOn(periods, day)) - 1)
  }
  if (today > since) principal += byDay.get(today.getTime()) ?? 0
  return {
    earned,
    /** O que o próximo dia útil deve render. */
    perDay:
      Math.max(0, principal + earned) *
      (dailyFactor(rateOn(rates, today), percentOn(periods, today)) - 1),
  }
}
