import 'server-only'

import { GetFormatterForCurrency } from '@/lib/helpers'
import { prisma } from '@/lib/prisma'
import { notify } from '@/lib/notifications'

/** Início e fim (exclusivo) do mês civil em UTC, como no histórico do app. */
export function monthRange(reference = new Date()) {
  const start = new Date(
    Date.UTC(reference.getUTCFullYear(), reference.getUTCMonth(), 1),
  )
  const end = new Date(
    Date.UTC(reference.getUTCFullYear(), reference.getUTCMonth() + 1, 1),
  )
  const key = `${start.getUTCFullYear()}-${String(start.getUTCMonth() + 1).padStart(2, '0')}`
  return { start, end, key }
}

/** Quanto já foi gasto no mês em cada categoria. */
export async function spentByCategory(
  userId: string,
  categoryIds: string[],
  reference = new Date(),
) {
  if (categoryIds.length === 0) return new Map<string, number>()
  const { start, end } = monthRange(reference)
  const rows = await prisma.transaction.groupBy({
    by: ['categoryId'],
    where: {
      userId,
      type: 'expanse',
      isActive: true,
      categoryId: { in: categoryIds },
      date: { gte: start, lt: end },
    },
    _sum: { amount: true },
  })
  return new Map(rows.map((row) => [row.categoryId, row._sum.amount ?? 0]))
}

async function currencyFor(userId: string) {
  const settings = await prisma.userSettings.findUnique({
    where: { userId },
    select: { currency: true },
  })
  return settings?.currency || 'BRL'
}

type BudgetWithCategory = {
  id: string
  userId: string
  amount: number
  alertPercent: number
  revision: number
  categoryId: string
  category: { name: string; icon: string }
}

function label(budget: BudgetWithCategory) {
  return `${budget.category.icon} ${budget.category.name}`
}

/** Aviso de que o teto foi ativado, com a situação do mês. */
export async function notifyBudgetActivated(budget: BudgetWithCategory) {
  const [currency, spent] = await Promise.all([
    currencyFor(budget.userId),
    spentByCategory(budget.userId, [budget.categoryId]),
  ])
  const format = GetFormatterForCurrency(currency).format
  const used = spent.get(budget.categoryId) ?? 0
  await notify({
    userId: budget.userId,
    kind: 'budget_activated',
    title: `Teto ativado: ${label(budget)}`,
    body: `Limite de ${format(budget.amount)} por mês. Você já gastou ${format(used)} neste mês e será avisado ao chegar a ${budget.alertPercent}% do teto.`,
    url: '/manage#tetos',
    dedupeKey: `budget:${budget.id}:r${budget.revision}:activated`,
  })
}

/**
 * Confere os tetos ativos do usuário e cria os avisos de "perto do teto" e
 * "teto atingido" do mês. Cada aviso tem uma chave única por teto, revisão e
 * mês: lançamentos vindos do app, do WhatsApp ou de faturas, em qualquer
 * aparelho, nunca geram o mesmo aviso duas vezes.
 */
export async function checkCategoryBudgets(
  userId: string,
  categoryIds?: string[],
) {
  const budgets = await prisma.categoryBudget.findMany({
    where: {
      userId,
      active: true,
      ...(categoryIds && { categoryId: { in: categoryIds } }),
    },
    include: { category: { select: { name: true, icon: true } } },
  })
  if (budgets.length === 0) return

  const { key: month } = monthRange()
  const spent = await spentByCategory(
    userId,
    budgets.map((b) => b.categoryId),
  )
  const format = GetFormatterForCurrency(await currencyFor(userId)).format

  for (const budget of budgets) {
    const used = spent.get(budget.categoryId) ?? 0
    if (budget.amount <= 0) continue
    const ratio = used / budget.amount
    const base = `budget:${budget.id}:r${budget.revision}:${month}`

    if (ratio >= 1) {
      await notify({
        userId,
        kind: 'budget_exceeded',
        title: `Teto atingido: ${label(budget)}`,
        body: `Você gastou ${format(used)} de ${format(budget.amount)} neste mês (${Math.round(ratio * 100)}%).`,
        url: '/manage#tetos',
        dedupeKey: `${base}:exceeded`,
      })
      continue
    }

    if (ratio * 100 >= budget.alertPercent) {
      // depois do aviso de teto atingido, o de "quase lá" não faz sentido
      const exceeded = await prisma.notification.findUnique({
        where: { userId_dedupeKey: { userId, dedupeKey: `${base}:exceeded` } },
        select: { id: true },
      })
      if (exceeded) continue
      await notify({
        userId,
        kind: 'budget_warning',
        title: `Perto do teto: ${label(budget)}`,
        body: `Você já gastou ${format(used)} de ${format(budget.amount)} neste mês (${Math.round(ratio * 100)}%). Restam ${format(budget.amount - used)}.`,
        url: '/manage#tetos',
        dedupeKey: `${base}:warning`,
      })
    }
  }
}

/**
 * Versão segura para chamar depois de gravar lançamentos: um erro no aviso
 * nunca desfaz nem quebra o lançamento.
 */
export async function checkBudgetsAfterWrite(
  userId: string,
  categoryIds?: string[],
) {
  try {
    await checkCategoryBudgets(userId, categoryIds)
  } catch (error) {
    console.error('Falha ao conferir os tetos de gasto', error)
  }
}
