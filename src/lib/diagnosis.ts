import { z } from 'zod'

import { Currencies, type CurrencyCode } from './currencies'

export const GOALS = ['reserve', 'debt', 'trip', 'home', 'control'] as const
export const LEAKS = [
  'food',
  'shopping',
  'subscriptions',
  'outings',
  'rides',
] as const
export const DEBTS = ['none', 'card', 'installments', 'late'] as const
export const RESERVES = ['none', 'under1', 'upTo3', 'upTo6', 'over6'] as const
export const HABITS = ['never', 'memory', 'sheet', 'app'] as const

const money = z.number().finite().min(0).max(1_000_000_000)

export const answersSchema = z.object({
  goal: z.enum(GOALS),
  income: money.positive(),
  essentials: money,
  extras: money,
  /** Onde os extras mais escapam. Sem extras, não há o que perguntar. */
  leak: z.enum(LEAKS).optional(),
  debt: z.enum(DEBTS),
  reserve: z.enum(RESERVES),
  habit: z.enum(HABITS),
  currency: z
    .string()
    .refine((code): code is CurrencyCode =>
      Currencies.some(({ value }) => value === code),
    ),
})
export type Answers = z.infer<typeof answersSchema>

const debtScore = { none: 100, card: 85, installments: 40, late: 5 } as const
const reserveScore = {
  none: 0,
  under1: 20,
  upTo3: 50,
  upTo6: 80,
  over6: 100,
} as const
const habitScore = { never: 0, memory: 25, sheet: 75, app: 100 } as const

// na ordem em que o assunto é mais urgente, para desempatar
const weights = { debt: 0.25, month: 0.35, reserve: 0.25, habit: 0.15 } as const
export type Area = keyof typeof weights
export const AREAS = Object.keys(weights) as Area[]

export const STEPS = ['record', 'cap', 'bill', 'left', 'save'] as const
export type Step = (typeof STEPS)[number]
const stepOf = {
  debt: 'bill',
  month: 'left',
  reserve: 'save',
  habit: 'record',
} as const

/** Guardar 20% da renda vale a nota máxima do mês. */
const healthyShare = 0.2

/** Dois algarismos significativos, sempre para baixo: 1.234 vira 1.200. */
function roundDown(value: number) {
  if (value < 1) return 0
  const unit = 10 ** Math.max(0, Math.floor(Math.log10(value)) - 1)
  return Math.floor(value / unit) * unit
}

export type Level = 'storm' | 'cloudy' | 'clearing' | 'sunny'
export function levelOf(score: number): Level {
  if (score < 30) return 'storm'
  if (score < 55) return 'cloudy'
  return score < 80 ? 'clearing' : 'sunny'
}

/** O diagnóstico inteiro sai destas contas, sem IA. */
export function diagnose(answers: Answers) {
  const { income, essentials, extras, goal, debt } = answers
  const left = income - essentials - extras
  const areas: Record<Area, number> = {
    debt: debtScore[debt],
    month: Math.round(
      Math.min(1, Math.max(0, left / income / healthyShare)) * 100,
    ),
    reserve: reserveScore[answers.reserve],
    habit: habitScore[answers.habit],
  }
  const score = Math.round(
    AREAS.reduce((sum, area) => sum + areas[area] * weights[area], 0),
  )
  const weakest = AREAS.reduce((worst, area) =>
    areas[area] < areas[worst] ? area : worst,
  )

  // quanto guardar por mês: o que já sobra, até 20%; no vermelho, 5% para começar
  const monthly = Math.max(
    1,
    roundDown(left > 0 ? Math.min(left, income * healthyShare) : income * 0.05),
  )
  const target = Math.max(
    monthly,
    roundDown(
      {
        reserve: essentials * 3 || income,
        control: essentials || income,
        debt: income,
        trip: income,
        home: income * 6,
      }[goal],
    ),
  )
  const cap = answers.leak ? roundDown(extras * 0.4) : 0

  const first = stepOf[weakest]
  const steps = STEPS.filter(
    (step) =>
      (step !== 'cap' || cap > 0) && (step !== 'bill' || debt !== 'none'),
  ).sort((a, b) => Number(b === first) - Number(a === first))

  return {
    left,
    areas,
    score,
    level: levelOf(score),
    weakest,
    monthly,
    target,
    months: Math.ceil(target / monthly),
    /** Teto mensal para a categoria que mais escapa; 0 se não houver. */
    cap,
    steps,
  }
}

/** O que aconteceu no app depois da importação. */
export type Activity = {
  records: number
  bills: number
  monthIncome: number
  monthExpenses: number
  saved: number
  /** Teto em vigor, que a pessoa pode ter mudado. Nulo se foi apagado. */
  cap: { limit: number; spent: number } | null
}

const share = (value: number) => Math.min(1, Math.max(0, value))

/** Quanto de cada passo está feito, de 0 a 1. */
export function stepProgress(
  step: Step,
  activity: Activity,
  monthly: number,
): number {
  const { records, bills, monthIncome, monthExpenses, saved, cap } = activity
  switch (step) {
    case 'record':
      return share(records / RECORDS_GOAL)
    case 'bill':
      return share(bills)
    case 'left':
      return share((monthIncome - monthExpenses) / monthly)
    case 'save':
      return share(saved / monthly)
    case 'cap':
      // sem nenhum gasto anotado não dá para dizer que o teto foi respeitado
      return cap && cap.spent > 0 && cap.spent <= cap.limit ? 1 : 0
  }
}
export const RECORDS_GOAL = 10
