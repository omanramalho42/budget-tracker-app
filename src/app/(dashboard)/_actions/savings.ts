'use server'

import { getTranslations } from 'next-intl/server'
import { redirect } from 'next/navigation'

import { currentUser } from '@clerk/nextjs/server'
import type { SavingsGoal } from '@prisma/client'
import { z } from 'zod'

import { cdiRates } from '@/lib/cdi-rate'
import {
  changePercent,
  simulateYield,
  type CdiRate,
  type YieldPeriod,
} from '@/lib/cdi-yield'
import { prisma } from '@/lib/prisma'
import { formatDay, parseDay } from '@/lib/reminders'
import { personFields, toPerson, visibleGoals } from '@/lib/social'
import { notifyPeople } from '@/lib/social-notify'
import { savedPlan } from '@/lib/goal-plan'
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

/** Quanto uma pessoa guardou: em conjunto, cada um só mexe no que é seu. */
async function contributionOf(
  tx: Tx,
  goal: Pick<SavingsGoal, 'id' | 'userId'>,
  userId: string,
) {
  const { _sum } = await tx.savingsDeposit.aggregate({
    where: {
      goalId: goal.id,
      OR: [
        { authorId: userId },
        // movimentação antiga, sem autor: é do dono
        ...(goal.userId === userId ? [{ authorId: null }] : []),
      ],
    },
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

/** Para guardar e retirar: vale também para quem entrou no cofrinho. */
async function getVisibleGoal(userId: string, id: string) {
  const t = await getTranslations('SavingsErrors')
  const goal = await prisma.savingsGoal.findFirst({
    where: { id, ...visibleGoals(userId) },
    include: { members: { select: { userId: true } } },
  })
  if (!goal) throw new Error(t('goalNotFound'))
  return goal
}

const PeriodsSchema = z.array(
  z.object({
    since: z.string().transform(parseDay),
    percent: z.number().nullable(),
  }),
)
const readPeriods = (goal: Pick<SavingsGoal, 'yieldPeriods'>) =>
  PeriodsSchema.parse(goal.yieldPeriods)
const writePeriods = (periods: YieldPeriod[]) =>
  periods.map(({ since, percent }) => ({ since: formatDay(since), percent }))

/** Muda quando o rendimento é registrado ou desfeito, em qualquer aba. */
const yieldRevision = (
  goal: Pick<SavingsGoal, 'yieldBase'>,
  deposits: { id: string; isYield: boolean }[],
) =>
  [
    goal.yieldBase,
    ...deposits.flatMap(({ id, isYield }) => (isYield ? [id] : [])).sort(),
  ].join()

/** Rendimento simulado e ainda não registrado, sem arredondar. */
function pendingYield(
  goal: Pick<SavingsGoal, 'yieldPeriods' | 'yieldBase'>,
  deposits: { amount: number; date: Date }[],
  rates: CdiRate[],
) {
  return simulateYield({
    movements: deposits.map(({ amount, date }) => ({
      amount,
      day: parseDay(todayInBrazil(date)),
    })),
    rates,
    periods: readPeriods(goal),
    base: goal.yieldBase,
    today: parseDay(todayInBrazil()),
  })
}

export async function GetSavingsGoals() {
  const userDb = await getUserDb()

  const goals = await prisma.savingsGoal.findMany({
    where: visibleGoals(userDb.id),
    orderBy: [{ archived: 'asc' }, { createdAt: 'asc' }],
    include: {
      user: { select: personFields },
      members: {
        orderBy: { createdAt: 'asc' },
        include: { user: { select: personFields } },
      },
      deposits: {
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
        include: { author: { select: personFields } },
      },
    },
  })
  const rates = goals.some((goal) => readPeriods(goal).length)
    ? await cdiRates() : []

  return goals.map((goal) => {
    const { deposits, user, members, ...rest } = goal
    const contributed = (id: string) =>
      Math.round(
        deposits.reduce(
          (sum, d) =>
            (d.authorId ?? goal.userId) === id ? sum + d.amount : sum,
          0,
        ) * 100,
      ) / 100
    const { earned, perDay } = pendingYield(goal, deposits, rates)
    return {
      ...rest,
      plan: savedPlan(goal.plan),
      ...summarizeGoal(goal, deposits),
      isOwner: goal.userId === userDb.id,
      /** Quanto eu guardei; sozinho, é igual ao total. */
      mine: contributed(userDb.id),
      /** O dono primeiro; uma só pessoa quando o cofrinho não é dividido. */
      people: [user, ...members.map((member) => member.user)].map((person) => ({
        ...toPerson(person),
        saved: contributed(person.id),
      })),
      yield: {
        // para baixo: não mostra um centavo que ainda não rendeu
        pending: Math.floor(earned * 100 + 1e-6) / 100,
        perDay,
        revision: yieldRevision(goal, deposits),
        registered:
          Math.round(
            deposits.reduce((sum, d) => sum + (d.isYield ? d.amount : 0), 0) *
              100,
          ) / 100,
        /** CDI anual em vigor; null se nunca foi possível consultar. */
        annualRate: rates.at(-1)?.annualRate ?? null,
      },
      // as últimas movimentações bastam para o histórico do cartão
      deposits: deposits.slice(0, 50).map(({ author, ...deposit }) => ({
        ...deposit,
        authorName: toPerson(author ?? user).name,
        isMine: (deposit.authorId ?? goal.userId) === userDb.id,
      })),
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
          yieldPeriods: writePeriods(
            changePercent([], data.cdiPercent, parseDay(todayInBrazil())),
          ),
        }),
    },
  })
}

export async function UpdateSavingsGoal(form: UpdateSavingsGoalSchemaType) {
  const data = UpdateSavingsGoalSchema.parse(form)
  const userDb = await getUserDb()
  const goal = await getOwnedGoal(userDb.id, data.id)
  const cdiPercent = goal.currency === 'BRL' ? data.cdiPercent || null : null

  return prisma.$transaction(async (tx) => {
    await lockGoalBalance(tx, data.id)
    const current = await tx.savingsGoal.findUniqueOrThrow({
      where: { id: data.id },
    })
    return tx.savingsGoal.update({
      where: { id: data.id },
      data: {
        name: data.name,
        icon: data.icon || '🐷',
        color: data.color,
        targetAmount: data.targetAmount,
        targetDate: data.targetDate ?? null,
        ...(current.cdiPercent !== cdiPercent && {
          cdiPercent,
          yieldPeriods: writePeriods(
            changePercent(
              readPeriods(current),
              cdiPercent,
              parseDay(todayInBrazil()),
            ),
          ),
        }),
      },
    })
  })
}

/** Muda só o prazo, escolhido em parcelas. */
export async function SetGoalDeadline(form: { id: string; day: string }) {
  const { id } = GoalIdSchema.parse(form)
  const day = z.string().date().parse(form.day)
  const userDb = await getUserDb()
  await getOwnedGoal(userDb.id, id)
  await prisma.savingsGoal.update({
    where: { id },
    // meio-dia: em nenhum fuso daqui o prazo cai no dia anterior
    data: { targetDate: new Date(`${day}T12:00:00Z`) },
  })
}

/** Marca ou desmarca um passo do plano. */
export async function CheckPlanStep(form: {
  id: string
  step: number
  done: boolean
}) {
  const { id } = GoalIdSchema.parse(form)
  const step = z.number().int().min(0).parse(form.step)
  const done = z.boolean().parse(form.done)
  const userDb = await getUserDb()
  await getOwnedGoal(userDb.id, id)
  await prisma.$transaction(async (tx) => {
    // dois toques seguidos não podem apagar a marca um do outro
    await lockGoalBalance(tx, id)
    const goal = await tx.savingsGoal.findUniqueOrThrow({
      where: { id },
      select: { plan: true },
    })
    const plan = savedPlan(goal.plan)
    if (!plan || step >= plan.steps.length) throw new Error('Step not found')
    const others = plan.done.filter((index) => index !== step)
    await tx.savingsGoal.update({
      where: { id },
      data: { plan: { ...plan, done: done ? [...others, step] : others } },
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
  const goal = await getOwnedGoal(userDb.id, id)
  const members = await prisma.goalMember.findMany({ where: { goalId: id } })

  // as movimentações e os participantes saem junto (onDelete: Cascade)
  await prisma.savingsGoal.delete({ where: { id } })
  await notifyPeople(
    members.map(({ userId }) => userId),
    { event: 'goal_deleted', person: toPerson(userDb).name, title: goal.name },
    id,
  )
}

export async function AddSavingsMovement(form: SavingsMovementSchemaType) {
  const t = await getTranslations('SavingsErrors')
  const data = SavingsMovementSchema.parse(form)
  const userDb = await getUserDb()
  const visible = await getVisibleGoal(userDb.id, data.goalId)

  const result = await prisma.$transaction(async (tx) => {
    const saved = await lockGoalBalance(tx, data.goalId)
    // com a linha travada: quem saiu ou foi tirado agora não mexe mais
    const owner = await tx.savingsGoal.findFirst({
      where: { id: data.goalId, ...visibleGoals(userDb.id) },
      select: { id: true, userId: true },
    })
    if (!owner) throw new Error(t('goalNotFound'))
    if (data.kind === 'withdraw') {
      // confere o saldo com a linha travada para não deixar o cofrinho negativo
      const mine = await contributionOf(tx, owner, userDb.id)
      if (toCents(data.amount) > toCents(Math.min(saved, mine))) {
        throw new Error(t('theAmountIsGreaterThanWhats'))
      }
    }

    const isYield = data.kind === 'yield'
    if (isYield) {
      // o valor do banco substitui a simulação, que recomeça de hoje
      const goal = await tx.savingsGoal.findUniqueOrThrow({
        where: { id: data.goalId },
        include: { deposits: { select: { id: true, isYield: true } } },
      })
      // outra aba já registrou: confirmar de novo contaria duas vezes
      if (yieldRevision(goal, goal.deposits) !== data.revision)
        return { stale: true, id: null, reached: false }
      await tx.savingsGoal.update({
        where: { id: data.goalId },
        data: {
          yieldBase: 0,
          yieldPeriods: goal.cdiPercent
            ? writePeriods(
                changePercent([], goal.cdiPercent, parseDay(todayInBrazil())),
              )
            : [],
        },
      })
    }
    const { id } = await tx.savingsDeposit.create({
      data: {
        goalId: data.goalId,
        authorId: userDb.id,
        amount: data.kind === 'withdraw' ? -data.amount : data.amount,
        note: data.note || null,
        isYield,
      },
    })
    return {
      stale: false,
      id,
      reached:
        data.kind !== 'withdraw' &&
        toCents(saved) < toCents(visible.targetAmount) &&
        toCents(saved) + toCents(data.amount) >= toCents(visible.targetAmount),
    }
  })
  if (result.id && data.kind !== 'withdraw')
    await notifyPeople(
      [visible.userId, ...visible.members.map(({ userId }) => userId)].filter(
        (id) => id !== userDb.id,
      ),
      {
        event: result.reached ? 'goal_reached' : 'goal_saved',
        person: toPerson(userDb).name,
        title: visible.name,
        cents: toCents(data.amount),
        currency: visible.currency,
      },
      result.id,
    )
  return { stale: result.stale }
}

export async function DeleteSavingsMovement(form: { id: string }) {
  const t = await getTranslations('SavingsErrors')
  const { id } = GoalIdSchema.parse(form)
  const userDb = await getUserDb()

  const movement = await prisma.savingsDeposit.findFirst({
    where: {
      id,
      goal: visibleGoals(userDb.id),
      // só quem lançou desfaz; as antigas, sem autor, são do dono
      OR: [
        { authorId: userDb.id },
        { authorId: null, goal: { userId: userDb.id } },
      ],
    },
    include: { goal: { select: { id: true, userId: true } } },
  })
  if (!movement) throw new Error(t('movementNotFound'))

  return prisma.$transaction(async (tx) => {
    const saved = Math.min(
      await lockGoalBalance(tx, movement.goalId),
      await contributionOf(tx, movement.goal, userDb.id),
    )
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
