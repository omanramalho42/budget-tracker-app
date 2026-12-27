'use server'

import { getTranslations } from 'next-intl/server'
import { redirect } from 'next/navigation'

import { currentUser } from '@clerk/nextjs/server'
import type { SavingsGoal } from '@prisma/client'

import { cdiRates } from '@/lib/cdi-rate'
import { simulateYield, type CdiRate } from '@/lib/cdi-yield'
import { prisma } from '@/lib/prisma'
import { parseDay } from '@/lib/reminders'
import { summarizeGoal } from '@/lib/savings'
import { todayInBrazil } from '@/lib/whatsapp-assistant/understand'

import {
  GoalIdSchema,
  SavingsGoalSchema,
  SavingsGoalSchemaType,
  SavingsMovementSchema,
  SavingsMovementSchemaType,
  UpdateSavingsGoalSchema,
  UpdateSavingsGoalSchemaType,
} from '@/schema/savings'

async function getUserDb() {
  const t = await getTranslations('SavingsErrors')
  const user = await currentUser()
  if (!user) redirect('/sign-in')

  const userDb = await prisma.user.findFirst({
    where: { clerkUserId: user.id },
  })
  if (!userDb) throw new Error(t('userNotFound'))

  return userDb
}

type Tx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0]

// Trava a linha do objetivo até o fim da transação: duas retiradas ao mesmo
// tempo não conseguem passar pela mesma conferência de saldo.
async function lockGoalBalance(tx: Tx, goalId: string) {
  await tx.$queryRaw`SELECT "id" FROM "SavingsGoal" WHERE "id" = ${goalId} FOR UPDATE`
  const { _sum } = await tx.savingsDeposit.aggregate({
    where: { goalId },
    _sum: { amount: true },
  })
  return _sum.amount ?? 0
}

const toCents = (value: number) => Math.round(value * 100)

async function getOwnedGoal(userId: string, id: string) {
  const t = await getTranslations('SavingsErrors')
  const goal = await prisma.savingsGoal.findFirst({ where: { id, userId } })
  if (!goal) throw new Error(t('goalNotFound'))
  return goal
}

/** Rendimento simulado e ainda não registrado, sem arredondar. */
function pendingYield(
  goal: Pick<SavingsGoal, 'cdiPercent' | 'yieldSince' | 'yieldBase'>,
  deposits: { amount: number; date: Date }[],
  rates: CdiRate[],
) {
  const { cdiPercent, yieldSince: since, yieldBase: base } = goal
  if (!cdiPercent || !since) return { earned: base, perDay: 0 }
  return simulateYield({
    movements: deposits.map(({ amount, date }) => ({
      amount,
      day: parseDay(todayInBrazil(date)),
    })),
    rates,
    cdiPercent,
    since,
    base,
    today: parseDay(todayInBrazil()),
  })
}

export async function GetSavingsGoals() {
  const userDb = await getUserDb()

  const goals = await prisma.savingsGoal.findMany({
    where: { userId: userDb.id },
    orderBy: [{ archived: 'asc' }, { createdAt: 'asc' }],
    include: {
      deposits: { orderBy: [{ date: 'desc' }, { createdAt: 'desc' }] },
    },
  })
  const rates = goals.some((goal) => goal.cdiPercent) ? await cdiRates() : []

  return goals.map((goal) => {
    const { deposits, yieldBase: _base, ...rest } = goal
    const { earned, perDay } = pendingYield(goal, deposits, rates)
    return {
      ...rest,
      ...summarizeGoal(goal, deposits),
      yield: {
        // para baixo: não mostra um centavo que ainda não rendeu
        pending: Math.floor(earned * 100 + 1e-6) / 100,
        perDay,
        registered:
          Math.round(
            deposits.reduce((sum, d) => sum + (d.isYield ? d.amount : 0), 0) *
              100,
          ) / 100,
        /** CDI anual em vigor; null se nunca foi possível consultar. */
        annualRate: rates.at(-1)?.annualRate ?? null,
      },
      // as últimas movimentações bastam para o histórico do cartão
      deposits: deposits.slice(0, 50),
    }
  })
}

export type SavingsGoalWithSummary = Awaited<
  ReturnType<typeof GetSavingsGoals>
>[number]

export async function CreateSavingsGoal(form: SavingsGoalSchemaType) {
  const data = SavingsGoalSchema.parse(form)
  const userDb = await getUserDb()

  const settings = await prisma.userSettings.findUnique({
    where: { userId: userDb.id },
    select: { currency: true },
  })

  const currency = settings?.currency || 'BRL'

  return prisma.savingsGoal.create({
    data: {
      userId: userDb.id,
      name: data.name,
      icon: data.icon || '🐷',
      color: data.color,
      targetAmount: data.targetAmount,
      targetDate: data.targetDate ?? null,
      currency,
      // o CDI só faz sentido em reais
      ...(currency === 'BRL' &&
        data.cdiPercent && {
          cdiPercent: data.cdiPercent,
          yieldSince: parseDay(todayInBrazil()),
        }),
    },
  })
}

export async function UpdateSavingsGoal(form: UpdateSavingsGoalSchemaType) {
  const data = UpdateSavingsGoalSchema.parse(form)
  const userDb = await getUserDb()
  const goal = await getOwnedGoal(userDb.id, data.id)
  const cdiPercent = goal.currency === 'BRL' ? data.cdiPercent || null : null
  const rates =
    goal.cdiPercent && goal.cdiPercent !== cdiPercent ? await cdiRates() : []

  return prisma.$transaction(async (tx) => {
    await lockGoalBalance(tx, data.id)
    const current = await tx.savingsGoal.findUniqueOrThrow({
      where: { id: data.id },
      include: { deposits: { select: { amount: true, date: true } } },
    })
    return tx.savingsGoal.update({
      where: { id: data.id },
      data: {
        name: data.name,
        icon: data.icon || '🐷',
        color: data.color,
        targetAmount: data.targetAmount,
        targetDate: data.targetDate ?? null,
        // a nova taxa vale de hoje em diante: o que já rendeu fica como está
        ...(current.cdiPercent !== cdiPercent && {
          cdiPercent,
          yieldBase: pendingYield(current, current.deposits, rates).earned,
          yieldSince: cdiPercent ? parseDay(todayInBrazil()) : null,
        }),
      },
    })
  })
}

export async function SetSavingsGoalArchived(form: {
  id: string
  archived: boolean
}) {
  const { id } = GoalIdSchema.parse(form)
  const userDb = await getUserDb()
  await getOwnedGoal(userDb.id, id)

  return prisma.savingsGoal.update({
    where: { id },
    data: { archived: Boolean(form.archived) },
  })
}

export async function DeleteSavingsGoal(form: { id: string }) {
  const { id } = GoalIdSchema.parse(form)
  const userDb = await getUserDb()
  await getOwnedGoal(userDb.id, id)

  // as movimentações saem junto (onDelete: Cascade)
  return prisma.savingsGoal.delete({ where: { id } })
}

export async function AddSavingsMovement(form: SavingsMovementSchemaType) {
  const t = await getTranslations('SavingsErrors')
  const data = SavingsMovementSchema.parse(form)
  const userDb = await getUserDb()
  await getOwnedGoal(userDb.id, data.goalId)

  return prisma.$transaction(async (tx) => {
    const saved = await lockGoalBalance(tx, data.goalId)
    if (data.kind === 'withdraw') {
      // confere o saldo com a linha travada para não deixar o cofrinho negativo
      if (toCents(data.amount) > toCents(saved)) {
        throw new Error(t('theAmountIsGreaterThanWhats'))
      }
    }

    const isYield = data.kind === 'yield'
    if (isYield) {
      // o valor do banco substitui a simulação, que recomeça de hoje
      const goal = await tx.savingsGoal.findUniqueOrThrow({
        where: { id: data.goalId },
        select: { cdiPercent: true },
      })
      await tx.savingsGoal.update({
        where: { id: data.goalId },
        data: {
          yieldBase: 0,
          yieldSince: goal.cdiPercent ? parseDay(todayInBrazil()) : null,
        },
      })
    }
    return tx.savingsDeposit.create({
      data: {
        goalId: data.goalId,
        amount: data.kind === 'withdraw' ? -data.amount : data.amount,
        note: data.note || null,
        isYield,
      },
    })
  })
}

export async function DeleteSavingsMovement(form: { id: string }) {
  const t = await getTranslations('SavingsErrors')
  const { id } = GoalIdSchema.parse(form)
  const userDb = await getUserDb()

  const movement = await prisma.savingsDeposit.findFirst({
    where: { id, goal: { userId: userDb.id } },
  })
  if (!movement) throw new Error(t('movementNotFound'))

  return prisma.$transaction(async (tx) => {
    const saved = await lockGoalBalance(tx, movement.goalId)
    // desfazer um depósito não pode deixar o saldo negativo
    if (toCents(saved) - toCents(movement.amount) < 0) {
      throw new Error(
        t('cantUndoTheAmountHasAlready'),
      )
    }
    // o rendimento volta a ser só simulado
    if (movement.isYield)
      await tx.savingsGoal.update({
        where: { id: movement.goalId },
        data: { yieldBase: { increment: movement.amount } },
      })
    return tx.savingsDeposit.delete({ where: { id } })
  })
}
