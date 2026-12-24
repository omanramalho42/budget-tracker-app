import 'server-only'
import type { FinancialAssistant } from '@prisma/client'
import { GetFormatterForCurrency } from '@/lib/helpers'
import { getUserTranslator } from '@/i18n/region'
import { prisma } from '@/lib/prisma'
import {
  budgetStatus,
  nextExpenseOccurrence,
} from './financial-assistant-rules'

type SavedAssistant = FinancialAssistant & { category: { name: string } | null }
type Status = {
  level: 'normal' | 'warning' | 'high'
  message: string
  percent?: number
}

export async function getCustomAssistants(userId: string) {
  const [assistants, categories, settings] = await Promise.all([
    prisma.financialAssistant.findMany({
      where: { userId },
      include: { category: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.category.findMany({
      where: { userId, type: 'expanse' },
      select: { id: true, name: true, icon: true },
      orderBy: { name: 'asc' },
    }),
    prisma.userSettings.findUnique({
      where: { userId },
      select: { currency: true },
    }),
  ])
  const currency = settings?.currency || 'BRL'
  const statuses = await evaluateAssistants(userId, assistants, currency)
  return {
    categories,
    currency,
    assistants: assistants.map(({ userId: _user, ...assistant }, index) => ({
      ...assistant,
      status: statuses[index],
    })),
  }
}

export async function evaluateAssistants(
  userId: string,
  assistants: SavedAssistant[],
  currency: string,
  now = new Date(),
): Promise<Status[]> {
  const t = await getUserTranslator(userId)
  const year = now.getUTCFullYear()
  const month = now.getUTCMonth()
  const today = new Date(Date.UTC(year, month, now.getUTCDate()))
  const monthStart = new Date(Date.UTC(year, month, 1))
  const lastStart = new Date(Date.UTC(year, month - 1, 1))
  const previousStart = new Date(Date.UTC(year, month - 2, 1))
  const tomorrow = new Date(Date.UTC(year, month, now.getUTCDate() + 1))
  const base = { userId, isActive: true, type: 'expanse' } as const
  const categories = assistants.filter(
    (a) => a.enabled && a.categoryId && a.kind !== 'UPCOMING_RECURRING',
  )
  const categoryIds = Array.from(
    new Set(categories.flatMap((a) => (a.categoryId ? [a.categoryId] : []))),
  )
  const recurring = assistants.filter(
    (a) => a.enabled && a.kind === 'UPCOMING_RECURRING',
  )
  const recurringWindow = new Date(
    Date.UTC(
      year,
      month,
      now.getUTCDate() + Math.max(0, ...recurring.map((a) => a.threshold)),
    ),
  )
  const [totals, recurringExpenses] = await Promise.all([
    categoryIds.length
      ? Promise.all(
          [
            [previousStart, lastStart],
            [lastStart, monthStart],
            [monthStart, tomorrow],
          ].map(([gte, lt]) =>
            prisma.transaction.groupBy({
              by: ['categoryId'],
              where: {
                ...base,
                categoryId: { in: categoryIds },
                date: { gte, lt },
              },
              _sum: { amount: true },
              _count: { _all: true },
            }),
          ),
        )
      : Promise.resolve([[], [], []]),
    recurring.length
      ? prisma.transaction.findMany({
          where: {
            ...base,
            isRecurring: true,
            recurrenceInterval: { not: null },
            date: { lt: recurringWindow },
          },
          select: { amount: true, date: true, recurrenceInterval: true },
        })
      : Promise.resolve([]),
  ])
  const [previous, last, current] = totals.map(
    (rows) => new Map(rows.map((row) => [row.categoryId, row])),
  )
  const occurrences = recurringExpenses.flatMap((item) =>
    item.recurrenceInterval
      ? [
          {
            amount: item.amount,
            date: nextExpenseOccurrence(
              item.date,
              item.recurrenceInterval,
              today,
            ),
          },
        ]
      : [],
  )
  const money = GetFormatterForCurrency(currency)

  return assistants.map((assistant): Status => {
    const { category, categoryId, kind, limitCents, threshold } = assistant
    if (!assistant.enabled)
      return { level: 'normal', message: t('AssistantStatus.assistantPaused') }
    if (kind === 'UPCOMING_RECURRING') {
      const end = new Date(Date.UTC(year, month, now.getUTCDate() + threshold))
      const upcoming = occurrences.filter((item) => item.date < end)
      const amount = upcoming.reduce((sum, item) => sum + item.amount, 0)
      return upcoming.length
        ? {
            level: 'warning',
            message: t('AssistantStatus.upcoming', { count: upcoming.length, threshold, amount: money.format(amount) }),
          }
        : {
            level: 'normal',
            message: t('AssistantStatus.noUpcoming', { threshold }),
          }
    }
    if (!category || !categoryId) {
      return {
        level: 'normal',
        message:
          t('AssistantStatus.selectAnExpenseCategoryToResume'),
      }
    }
    if (kind === 'CATEGORY_BUDGET' && limitCents) {
      if (assistant.currency !== currency) {
        return {
          level: 'normal',
          message: t('AssistantStatus.updateTheBudgetLimitToYour'),
        }
      }
      const spent = Math.round(
        (current.get(categoryId)?._sum.amount ?? 0) * 100,
      )
      const status = budgetStatus(spent, limitCents, threshold)
      const difference = money.format(Math.abs(status.remainingCents) / 100)
      const balance =
        status.remainingCents > 0
          ? t('AssistantStatus.left', { difference })
          : status.remainingCents === 0
            ? t('AssistantStatus.limitReached')
            : t('AssistantStatus.exceeded', { difference })
      return {
        level: status.level,
        percent: status.percent,
        message: t('AssistantStatus.budgetThisMonth', { name: category.name, spent: money.format(spent / 100), limitCents: money.format(limitCents / 100), balance }),
      }
    }
    const prior = previous.get(categoryId)
    const latest = last.get(categoryId)
    const oldAmount = prior?._sum.amount ?? 0
    const newAmount = latest?._sum.amount ?? 0
    if (!prior || !latest || oldAmount <= 0) {
      return {
        level: 'normal',
        message: t('AssistantStatus.needsTwoMonths', { name: category.name }),
      }
    }
    const change = ((newAmount - oldAmount) / oldAmount) * 100
    const percent = Math.abs(change).toLocaleString(money.resolvedOptions().locale, {
      maximumFractionDigits: 1,
    })
    return {
      level: change >= threshold ? 'warning' : 'normal',
      message: t('AssistantStatus.monthChange', { name: category.name, oldAmount: money.format(oldAmount), newAmount: money.format(newAmount), value: change < 0 ? '−' : '+', percent }),
    }
  })
}
