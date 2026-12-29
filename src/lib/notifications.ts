import 'server-only'
import { auth } from '@clerk/nextjs/server'
import { Prisma } from '@prisma/client'
import { getUserTranslator } from '@/i18n/region'
import { prisma } from '@/lib/prisma'
import { evaluateAssistants } from '@/lib/financial-assistants'
import { GetFormatterForCurrency } from '@/lib/helpers'
import { STREAK_NOTICE, STREAK_NOTICE_MS } from '@/lib/push-notices'
import { socialNoticeUrl } from '@/lib/social-notices'

export async function recordBudgetActivation(userId: string, budget: {
  id: string
  categoryId: string
  name: string
  limitCents: number
  threshold: number
  currency: string
}) {
  const t = await getUserTranslator(userId)
  const { id, categoryId, name, limitCents, threshold, currency } = budget
  const limit = GetFormatterForCurrency(currency).format(limitCents / 100)
  return prisma.budgetNotification.createManyAndReturn({
    skipDuplicates: true,
    data: {
      userId,
      dedupeKey: `${id}:activated:${categoryId}:${currency}:${limitCents}:${threshold}`,
      title: t('BudgetNotices.budgetTurnedOn'),
      message: t('BudgetNotices.activationDetail', { name, limit, threshold }),
    },
    select: { id: true },
  })
}

/** Os avisos que aparecem no sino. */
const inbox = (userId: string) => ({
  userId,
  dismissedAt: null,
  NOT: {
    dedupeKey: { startsWith: STREAK_NOTICE },
    createdAt: { lt: new Date(Date.now() - STREAK_NOTICE_MS) },
  },
})

/** Número no ícone do app. */
export const countUnreadNotifications = (userId: string) =>
  prisma.budgetNotification.count({
    where: { ...inbox(userId), readAt: null },
  })

export async function getBudgetNotifications(userId: string) {
  try {
    const notifications = await prisma.budgetNotification.findMany({
      where: inbox(userId),
      orderBy: { createdAt: 'desc' },
      take: 50,
      select: {
        id: true,
        dedupeKey: true,
        title: true,
        message: true,
        createdAt: true,
        readAt: true,
      },
    })
    return notifications.map(({ createdAt, readAt, dedupeKey, ...item }) => ({
      ...item,
      url: socialNoticeUrl(dedupeKey, item.id),
      createdAt: createdAt.toISOString(),
      readAt: readAt?.toISOString() ?? null,
    }))
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2021'
    )
      return null
    throw error
  }
}

export async function getNotificationUserId() {
  const { userId: clerkUserId } = await auth()
  if (!clerkUserId) return null
  const user = await prisma.user.findUnique({
    where: { clerkUserId },
    select: { id: true },
  })
  return user?.id ?? null
}

export async function recordBudgetNotifications(userId: string, now: Date) {
  const t = await getUserTranslator(userId)
  const [assistants, settings] = await Promise.all([
    prisma.financialAssistant.findMany({
      where: {
        userId,
        enabled: true,
        kind: 'CATEGORY_BUDGET',
        categoryId: { not: null },
      },
      include: { category: { select: { name: true } } },
    }),
    prisma.userSettings.findUnique({
      where: { userId },
      select: { currency: true },
    }),
  ])
  if (!assistants.length) return []
  const statuses = await evaluateAssistants(
    userId,
    assistants,
    settings?.currency ?? 'BRL',
    now,
  )
  const month = now.toISOString().slice(0, 7)
  const alerts = assistants.flatMap((assistant, index) => {
    const status = statuses[index]
    if (status.level === 'normal') return []
    const level = status.level === 'high' ? 'limit' : 'warning'
    return [
      {
        userId,
        dedupeKey: `${assistant.id}:${month}:${level}`,
        title:
          status.level === 'high'
            ? t('BudgetNotices.monthlyLimitReached')
            : t('BudgetNotices.budgetCloseToTheLimit'),
        message: status.message,
      },
    ]
  })
  if (!alerts.length) return []
  return prisma.budgetNotification.createManyAndReturn({
    data: alerts,
    skipDuplicates: true,
    select: { id: true },
  })
}
