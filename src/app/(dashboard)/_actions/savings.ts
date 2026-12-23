'use server'

import { getTranslations } from 'next-intl/server'
import { redirect } from 'next/navigation'

import { currentUser } from '@clerk/nextjs/server'

import { prisma } from '@/lib/prisma'
import { summarizeGoal } from '@/lib/savings'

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

export async function GetSavingsGoals() {
  const userDb = await getUserDb()

  const goals = await prisma.savingsGoal.findMany({
    where: { userId: userDb.id },
    orderBy: [{ archived: 'asc' }, { createdAt: 'asc' }],
    include: {
      deposits: { orderBy: [{ date: 'desc' }, { createdAt: 'desc' }] },
    },
  })

  return goals.map((goal) => {
    const { deposits, ...rest } = goal
    return {
      ...rest,
      ...summarizeGoal(goal, deposits),
      // as últimas movimentações bastam para o histórico do cartão
      deposits: deposits.slice(0, 10),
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

  return prisma.savingsGoal.create({
    data: {
      userId: userDb.id,
      name: data.name,
      icon: data.icon || '🐷',
      color: data.color,
      targetAmount: data.targetAmount,
      targetDate: data.targetDate ?? null,
      currency: settings?.currency || 'BRL',
    },
  })
}

export async function UpdateSavingsGoal(form: UpdateSavingsGoalSchemaType) {
  const data = UpdateSavingsGoalSchema.parse(form)
  const userDb = await getUserDb()
  await getOwnedGoal(userDb.id, data.id)

  return prisma.savingsGoal.update({
    where: { id: data.id },
    data: {
      name: data.name,
      icon: data.icon || '🐷',
      color: data.color,
      targetAmount: data.targetAmount,
      targetDate: data.targetDate ?? null,
    },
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

    return tx.savingsDeposit.create({
      data: {
        goalId: data.goalId,
        amount: data.kind === 'withdraw' ? -data.amount : data.amount,
        note: data.note || null,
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
    return tx.savingsDeposit.delete({ where: { id } })
  })
}
