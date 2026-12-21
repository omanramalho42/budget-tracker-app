'use server'

import { redirect } from 'next/navigation'
import { z } from 'zod'

import { currentUser } from '@clerk/nextjs/server'

import { prisma } from '@/lib/prisma'
import {
  checkCategoryBudgets,
  notifyBudgetActivated,
  spentByCategory,
} from '@/lib/budgets'
import {
  CategoryBudgetSchema,
  CategoryBudgetSchemaType,
} from '@/schema/budgets'

async function getUserDb() {
  const user = await currentUser()
  if (!user) redirect('/sign-in')

  const userDb = await prisma.user.findFirst({
    where: { clerkUserId: user.id },
    select: { id: true },
  })
  if (!userDb) throw new Error('Usuário não encontrado')
  return userDb
}

const budgetInclude = {
  category: { select: { name: true, icon: true } },
} as const

/** Ativação: avisa que o teto foi ligado e já confere o mês atual. */
async function afterActivation(budgetId: string) {
  const budget = await prisma.categoryBudget.findUniqueOrThrow({
    where: { id: budgetId },
    include: budgetInclude,
  })
  try {
    await notifyBudgetActivated(budget)
    await checkCategoryBudgets(budget.userId, [budget.categoryId])
  } catch (error) {
    console.error('Falha ao avisar sobre o teto', error)
  }
}

export async function GetCategoryBudgets() {
  const userDb = await getUserDb()
  const budgets = await prisma.categoryBudget.findMany({
    where: { userId: userDb.id },
    include: budgetInclude,
    orderBy: { createdAt: 'asc' },
  })
  const spent = await spentByCategory(
    userDb.id,
    budgets.map((b) => b.categoryId),
  )
  return budgets.map((budget) => ({
    id: budget.id,
    categoryId: budget.categoryId,
    categoryName: budget.category.name,
    categoryIcon: budget.category.icon,
    amount: budget.amount,
    alertPercent: budget.alertPercent,
    active: budget.active,
    spent: spent.get(budget.categoryId) ?? 0,
  }))
}

export type CategoryBudgetRow = Awaited<
  ReturnType<typeof GetCategoryBudgets>
>[number]

/** Cria ou altera o teto da categoria. Mudar o valor rearma os avisos. */
export async function SaveCategoryBudget(form: CategoryBudgetSchemaType) {
  const data = CategoryBudgetSchema.parse(form)
  const userDb = await getUserDb()

  const category = await prisma.category.findFirst({
    where: { id: data.categoryId, userId: userDb.id, type: 'expanse' },
    select: { id: true },
  })
  if (!category) throw new Error('Categoria não encontrada')

  const existing = await prisma.categoryBudget.findUnique({
    where: { categoryId: category.id },
  })

  if (!existing) {
    const created = await prisma.categoryBudget.create({
      data: {
        userId: userDb.id,
        categoryId: category.id,
        amount: data.amount,
        alertPercent: data.alertPercent,
      },
    })
    await afterActivation(created.id)
    return { id: created.id }
  }

  const changed =
    existing.amount !== data.amount ||
    existing.alertPercent !== data.alertPercent
  const updated = await prisma.categoryBudget.update({
    where: { id: existing.id },
    data: {
      amount: data.amount,
      alertPercent: data.alertPercent,
      ...(changed && { revision: { increment: 1 } }),
      ...(!existing.active && { active: true, revision: { increment: 1 } }),
    },
  })
  if (changed || !existing.active) await afterActivation(updated.id)
  return { id: updated.id }
}

export async function SetCategoryBudgetActive(id: string, active: boolean) {
  const userDb = await getUserDb()
  const budgetId = z.string().uuid().parse(id)
  const isActive = z.boolean().parse(active)

  const { count } = await prisma.categoryBudget.updateMany({
    where: { id: budgetId, userId: userDb.id, active: !isActive },
    data: {
      active: isActive,
      ...(isActive && { revision: { increment: 1 } }),
    },
  })
  if (count > 0 && isActive) await afterActivation(budgetId)
  return { ok: true }
}

export async function DeleteCategoryBudget(id: string) {
  const userDb = await getUserDb()
  await prisma.categoryBudget.deleteMany({
    where: { id: z.string().uuid().parse(id), userId: userDb.id },
  })
  return { ok: true }
}
