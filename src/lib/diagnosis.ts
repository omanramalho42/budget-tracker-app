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
export const PEOPLE = ['alone', 'shared', 'dependents'] as const
export const INCOME_TYPES = ['fixed', 'variable', 'mixed'] as const
export const IMPULSES = ['rarely', 'sometimes', 'often'] as const
export const SAVINGS = ['monthly', 'leftover', 'withdraws', 'never'] as const
export const SURPRISES = ['reserve', 'card', 'loan', 'unknown'] as const
export const BLOCKERS = ['forget', 'start', 'discipline', 'tight'] as const
export const HABITS = ['never', 'memory', 'sheet', 'app'] as const

const money = z.number().finite().min(0).max(1_000_000_000)

export const answersSchema = z.object({
  goal: z.enum(GOALS),
  income: money.positive(),
  essentials: money,
  extras: money,
  /** Onde os extras mais escapam. Sem extras, não há o que perguntar. */
  leak: z.enum(LEAKS).optional(),
  people: z.enum(PEOPLE),
  incomeType: z.enum(INCOME_TYPES),
  impulse: z.enum(IMPULSES),
  saving: z.enum(SAVINGS),
  surprise: z.enum(SURPRISES),
  blocker: z.enum(BLOCKERS),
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

const surpriseScore = { reserve: 100, card: 40, loan: 0, unknown: 10 } as const
const savingScore = {
  monthly: 100,
  leftover: 50,
  withdraws: 25,
  never: 0,
} as const
const impulseScore = { rarely: 100, sometimes: 50, often: 0 } as const
const blend = (main: number, other: number) =>
  Math.round(main * 0.75 + other * 0.25)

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

/** Parte dos extras que a categoria que mais escapa pode usar. */
const capShare = { rarely: 0.5, sometimes: 0.4, often: 0.3 } as const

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
    debt: blend(debtScore[debt], surpriseScore[answers.surprise]),
    month: Math.round(
      Math.min(1, Math.max(0, left / income / healthyShare)) * 100,
    ),
    reserve: blend(reserveScore[answers.reserve], savingScore[answers.saving]),
    habit: blend(habitScore[answers.habit], impulseScore[answers.impulse]),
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
  const steady =
    answers.incomeType === 'fixed' && answers.people !== 'dependents'
  const target = Math.max(
    monthly,
    roundDown(
      {
        // renda incerta ou gente que depende dela pedem uma reserva maior
        reserve: essentials * (steady ? 3 : 6) || income,
        control: essentials || income,
        debt: income,
        trip: income,
        home: income * 6,
      }[goal],
    ),
  )
  const cap = answers.leak ? roundDown(extras * capShare[answers.impulse]) : 0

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
    profile: profileOf(answers),
    monthly,
    target,
    months: Math.ceil(target / monthly),
    /** Teto mensal para a categoria que mais escapa; 0 se não houver. */
    cap,
    steps,
  }
}

/** O que as respostas revelam, na ordem em que o quiz pergunta. */
export function traitsOf(answers: Partial<Answers>) {
  const { income, essentials, extras } = answers
  const left =
    income !== undefined && essentials !== undefined && extras !== undefined
      ? income - essentials - extras
      : undefined
  const found = {
    dependents: answers.people === 'dependents',
    unsteady:
      answers.incomeType === 'variable' || answers.incomeType === 'mixed',
    heavyEssentials: !!income && (essentials ?? 0) / income > 0.6,
    overspending: left !== undefined && left < 0,
    tight: left !== undefined && left >= 0 && left / income! < 0.1,
    roomy: left !== undefined && left / income! >= healthyShare,
    impulsive: answers.impulse === 'often',
    hardToSave: answers.saving === 'never' || answers.saving === 'withdraws',
    saver: answers.saving === 'monthly',
    noReserve: answers.reserve === 'none' || answers.reserve === 'under1',
    protected: answers.reserve === 'upTo6' || answers.reserve === 'over6',
    exposed: answers.surprise === 'loan' || answers.surprise === 'unknown',
    lateDebt: answers.debt === 'late',
    heavyDebt: answers.debt === 'installments',
    untracked: answers.habit === 'never' || answers.habit === 'memory',
    organized: answers.habit === 'sheet' || answers.habit === 'app',
  }
  return (Object.keys(found) as (keyof typeof found)[]).filter(
    (trait) => found[trait],
  )
}
export type Trait = ReturnType<typeof traitsOf>[number]

export const PROFILES = [
  'firefighter',
  'tightrope',
  'spender',
  'starter',
  'autopilot',
  'builder',
  'balanced',
] as const
export type Profile = (typeof PROFILES)[number]

/** O perfil é o traço que mais pesa no plano. */
export function profileOf(answers: Answers): Profile {
  const has = (trait: Trait) => traitsOf(answers).includes(trait)
  if (has('lateDebt')) return 'firefighter'
  if (has('overspending')) return 'tightrope'
  if (has('impulsive')) return 'spender'
  if (has('hardToSave') || has('noReserve')) return 'starter'
  if (has('untracked')) return 'autopilot'
  return has('protected') && has('saver') ? 'builder' : 'balanced'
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
