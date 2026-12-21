import { z } from 'zod'

export const ASSISTANT_KINDS = [
  'CATEGORY_BUDGET',
  'CATEGORY_INCREASE',
  'UPCOMING_RECURRING',
] as const

export const ASSISTANT_PRESETS = {
  CATEGORY_BUDGET: {
    label: 'Limite mensal por categoria',
    name: 'Orçamento do mês',
    threshold: 80,
    max: 100,
    thresholdLabel: 'Avisar ao atingir (%)',
    question: 'Quanto ainda posso gastar nesta categoria neste mês?',
  },
  CATEGORY_INCREASE: {
    label: 'Aumento de gastos',
    name: 'Radar de gastos',
    threshold: 20,
    max: 500,
    thresholdLabel: 'Avisar a partir de um aumento de (%)',
    question:
      'Como os gastos desta categoria mudaram entre os dois meses fechados?',
  },
  UPCOMING_RECURRING: {
    label: 'Próximas despesas recorrentes',
    name: 'Contas a caminho',
    threshold: 7,
    max: 30,
    thresholdLabel: 'Acompanhar os próximos dias',
    question: 'Quanto reservar para os próximos gastos recorrentes?',
  },
}

export const assistantInput = z
  .object({
    id: z.string().uuid().optional(),
    name: z.string().trim().min(1).max(80),
    kind: z.enum(ASSISTANT_KINDS),
    enabled: z.boolean(),
    categoryId: z.string().uuid().nullable(),
    limitCents: z.number().int().min(1).max(1_000_000_000).nullable(),
    threshold: z.number().int().min(1),
  })
  .superRefine((input, ctx) => {
    const budget = input.kind === 'CATEGORY_BUDGET'
    const recurring = input.kind === 'UPCOMING_RECURRING'
    if (input.threshold > ASSISTANT_PRESETS[input.kind].max) {
      ctx.addIssue({
        code: 'custom',
        path: ['threshold'],
        message: 'Confira o limite do alerta.',
      })
    }
    if (!recurring && !input.categoryId) {
      ctx.addIssue({
        code: 'custom',
        path: ['categoryId'],
        message: 'Selecione uma categoria de despesa.',
      })
    }
    if (budget && !input.limitCents) {
      ctx.addIssue({
        code: 'custom',
        path: ['limitCents'],
        message: 'Informe um orçamento maior que zero.',
      })
    }
  })

export type AssistantInput = z.infer<typeof assistantInput>

export const HISTORY_REQUIREMENT =
  'Para estimar onde economizar, registre pelo menos cinco despesas distribuídas em dois meses já encerrados. Inclua as categorias e os depósitos para melhorar a análise.'

export function budgetStatus(
  spentCents: number,
  limitCents: number,
  threshold: number,
) {
  const percent = (spentCents * 100) / limitCents
  return {
    percent,
    remainingCents: limitCents - spentCents,
    level:
      spentCents >= limitCents
        ? 'high'
        : percent >= threshold
          ? 'warning'
          : 'normal',
  } as const
}

export function nextExpenseOccurrence(
  start: Date,
  interval: 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY',
  today: Date,
) {
  const year = start.getUTCFullYear()
  const month = start.getUTCMonth()
  const day = start.getUTCDate()
  const dayMs = 86_400_000
  if (interval === 'DAILY' || interval === 'WEEKLY') {
    const periodMs = (interval === 'DAILY' ? 1 : 7) * dayMs
    const anchor = Date.UTC(year, month, day)
    const periods = Math.max(
      1,
      Math.ceil((today.getTime() - anchor) / periodMs),
    )
    return new Date(anchor + periods * periodMs)
  }
  const monthsPerPeriod = interval === 'MONTHLY' ? 1 : 12
  const elapsedMonths =
    (today.getUTCFullYear() - year) * 12 + today.getUTCMonth() - month
  const periods = Math.max(1, Math.floor(elapsedMonths / monthsPerPeriod))
  function atPeriod(period: number) {
    const targetMonth = month + period * monthsPerPeriod
    const lastDay = new Date(Date.UTC(year, targetMonth + 1, 0)).getUTCDate()
    return new Date(Date.UTC(year, targetMonth, Math.min(day, lastDay)))
  }
  const candidate = atPeriod(periods)
  return candidate >= today ? candidate : atPeriod(periods + 1)
}
