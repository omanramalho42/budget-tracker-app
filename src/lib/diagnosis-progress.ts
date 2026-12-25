import 'server-only'
import { Prisma } from '@prisma/client'

import {
  answersSchema,
  diagnose,
  levelOf,
  stepProgress,
  type Activity,
} from '@/lib/diagnosis'
import { prisma } from '@/lib/prisma'

/** Diagnóstico importado e o que a pessoa fez no app desde então. */
export async function getDiagnosis(userId: string, now = new Date()) {
  const row = await prisma.diagnosis
    .findUnique({
      where: { userId },
      include: {
        assistant: { select: { limitCents: true, categoryId: true } },
        goal: { select: { deposits: { select: { amount: true } } } },
      },
    })
    .catch((error) => {
      // num preview, a tabela só existe depois que a migration vai para produção
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2021'
      )
        return null
      throw error
    })
  const parsed = answersSchema.safeParse(row?.answers)
  if (!row || !parsed.success) return null

  const month = {
    gte: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)),
    lt: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)),
  }
  const active = { userId, isActive: true }
  const { assistant, goal, createdAt } = row
  const [records, bills, totals, spent] = await Promise.all([
    prisma.transaction.count({
      where: { ...active, type: 'expanse', createdAt: { gte: createdAt } },
    }),
    prisma.invoiceImport.count({
      where: { userId, createdAt: { gte: createdAt } },
    }),
    prisma.transaction.groupBy({
      by: ['type'],
      where: { ...active, date: month },
      _sum: { amount: true },
    }),
    assistant?.categoryId
      ? prisma.transaction.aggregate({
          where: {
            ...active,
            type: 'expanse',
            date: month,
            categoryId: assistant.categoryId,
          },
          _sum: { amount: true },
        })
      : null,
  ])
  const total = (type: string) =>
    totals.find((row) => row.type === type)?._sum.amount ?? 0
  const activity: Activity = {
    records,
    bills,
    monthIncome: total('income'),
    monthExpenses: total('expanse'),
    saved: goal?.deposits.reduce((sum, { amount }) => sum + amount, 0) ?? 0,
    cap:
      assistant?.limitCents && spent
        ? { limit: assistant.limitCents / 100, spent: spent._sum.amount ?? 0 }
        : null,
  }

  const answers = parsed.data
  const result = diagnose(answers)
  const steps = result.steps.map((step) => ({
    step,
    progress: stepProgress(step, activity, result.monthly),
  }))
  const done =
    steps.reduce((sum, { progress }) => sum + progress, 0) / steps.length
  // o plano feito limpa o céu que falta
  const health = Math.round(result.score + (100 - result.score) * done)
  return {
    answers,
    result,
    activity,
    steps,
    percent: Math.floor(done * 100),
    health,
    level: levelOf(health),
  }
}
export type DiagnosisProgress = NonNullable<
  Awaited<ReturnType<typeof getDiagnosis>>
>
