// Perguntas e plano de um objetivo do Cofrinho, como a IA devolve e como o app
// guarda. Sem rede nem banco, para poder ser testado e usado também na tela.
import { z } from 'zod'

const line = (max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .transform((text) => text.slice(0, max))
const optionalLine = (max: number) =>
  z
    .string()
    .nullish()
    .transform((text) => text?.trim().slice(0, max) || null)
const amount = z
  .number()
  .finite()
  .min(0)
  .max(1_000_000_000)
  .transform((value) => Math.round(value * 100) / 100)

export const MAX_ANSWERS = 8

const QuestionSchema = z.object({
  text: line(200),
  kind: z.enum(['choice', 'money', 'text']),
  options: z.array(line(80)).max(6),
})
export type GoalQuestion = z.infer<typeof QuestionSchema>

export const questionsJsonSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['questions'],
  properties: {
    questions: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['text', 'kind', 'options'],
        properties: {
          text: { type: 'string' },
          kind: { type: 'string', enum: ['choice', 'money', 'text'] },
          options: { type: 'array', items: { type: 'string' } },
        },
      },
    },
  },
}

/** Uma pergunta de escolha sem opções vira texto livre. */
export function readQuestions(raw: unknown): GoalQuestion[] {
  const { questions } = z
    .object({ questions: z.array(QuestionSchema).min(1) })
    .parse(raw)
  return questions
    .slice(0, 6)
    .map((question) =>
      question.kind === 'choice' && question.options.length < 2
        ? { ...question, kind: 'text' as const, options: [] }
        : question,
    )
}

const text = { type: 'string' }
const nullable = (type: string) => ({ type: [type, 'null'] })
const object = (properties: Record<string, unknown>) => ({
  type: 'object',
  additionalProperties: false,
  required: Object.keys(properties),
  properties,
})
const list = (items: unknown) => ({ type: 'array', items })

export const planJsonSchema = object({
  summary: text,
  items: list(
    object({
      icon: text,
      name: text,
      amount: { type: 'number' },
      note: nullable('string'),
      options: list(
        object({
          name: text,
          price: nullable('number'),
          detail: nullable('string'),
          url: nullable('string'),
        }),
      ),
    }),
  ),
  steps: list(
    object({
      title: text,
      detail: nullable('string'),
      month: { type: 'integer' },
    }),
  ),
  tips: list(text),
})

const PlanSchema = z.object({
  summary: line(600),
  items: z
    .array(
      z.object({
        icon: z.string().transform((icon) => icon.trim().slice(0, 8) || '•'),
        name: line(80),
        amount,
        note: optionalLine(200),
        options: z
          .array(
            z.object({
              name: line(100),
              price: amount.nullable(),
              detail: optionalLine(200),
              url: optionalLine(1000),
            }),
          )
          .transform((options) => options.slice(0, 4)),
      }),
    )
    .min(1)
    .transform((items) => items.slice(0, 10)),
  steps: z
    .array(
      z.object({
        title: line(120),
        detail: optionalLine(300),
        month: z.number().int(),
      }),
    )
    .min(1)
    .transform((steps) => steps.slice(0, 12)),
  tips: z.array(line(240)).transform((tips) => tips.slice(0, 5)),
})

/** O que fica guardado no objetivo. */
export const SavedPlanSchema = PlanSchema.extend({
  createdAt: z.string(),
  /** Se os preços vieram da web; senão, são estimativas da IA. */
  searched: z.boolean(),
  /** Passos marcados como feitos, pela posição. */
  done: z.array(z.number().int().min(0)),
})
export type SavedPlan = z.infer<typeof SavedPlanSchema>

/** Compara páginas sem se importar com rastreio, `www` ou barra no fim. */
const pageOf = (url: string) => {
  try {
    const { protocol, hostname, pathname } = new URL(url)
    if (protocol !== 'https:' && protocol !== 'http:') return null
    return hostname.replace(/^www\./, '') + pathname.replace(/\/+$/, '')
  } catch {
    return null
  }
}

/**
 * Confere o plano da IA. Só fica o link de uma página que a busca abriu de
 * verdade, porque a IA pode inventar endereços.
 */
export function readPlan(
  raw: unknown,
  { months, sources, now }: { months: number; sources: string[]; now: Date },
): SavedPlan {
  const plan = PlanSchema.parse(raw)
  const seen = new Set(sources.map(pageOf))
  return {
    ...plan,
    items: plan.items.map((item) => ({
      ...item,
      options: item.options.map((option) => {
        const page = option.url && pageOf(option.url)
        return { ...option, url: page && seen.has(page) ? option.url : null }
      }),
    })),
    steps: plan.steps
      .map((step) => ({
        ...step,
        month: Math.min(months, Math.max(1, step.month)),
      }))
      .sort((a, b) => a.month - b.month),
    createdAt: now.toISOString(),
    searched: sources.length > 0,
    done: [],
  }
}

/** Plano guardado; null se não houver ou se o formato mudou. */
export function savedPlan(raw: unknown): SavedPlan | null {
  const parsed = SavedPlanSchema.safeParse(raw)
  return parsed.success ? parsed.data : null
}

/** Soma das partes e quanto sobra do teto; negativo se passar. */
export function planTotals(items: { amount: number }[], target: number) {
  const cents = items.reduce(
    (sum, item) => sum + Math.round(item.amount * 100),
    0,
  )
  return { total: cents / 100, left: (Math.round(target * 100) - cents) / 100 }
}

export const PlanRequestSchema = z.discriminatedUnion('step', [
  z.object({ step: z.literal('questions') }),
  z.object({
    step: z.literal('plan'),
    months: z.number().int().min(1).max(120),
    answers: z
      .array(
        z.object({
          question: z.string().trim().min(1).max(200),
          answer: z.string().trim().min(1).max(300),
        }),
      )
      .max(MAX_ANSWERS),
  }),
])
export type PlanRequest = z.infer<typeof PlanRequestSchema>
