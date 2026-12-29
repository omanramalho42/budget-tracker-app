import 'server-only'
import { Prisma } from '@prisma/client'

import { savedRegion } from '@/i18n/region'
import { TIME_ZONES } from '@/i18n/time-zones'
import {
  ACHIEVEMENTS,
  fromDay,
  isAchievementKey,
  reached,
  streakOf,
  toDay,
  type Facts,
} from '@/lib/achievements'
import { UNCATEGORIZED } from '@/lib/constants'
import { visibleGoals } from '@/lib/social'
import { prisma } from '@/lib/prisma'
import { summarizeGoal } from '@/lib/savings'
import { mainStepsDone, trailChoices } from '@/lib/trail'

async function todayOf(userId: string, now: Date) {
  const settings = await prisma.userSettings.findUnique({
    where: { userId },
    select: { language: true, country: true, tourProgress: true },
  })
  const { country } = savedRegion(settings ?? { language: null, country: null })
  const timeZone = TIME_ZONES[country]
  return {
    timeZone,
    today: toDay(now, timeZone),
    trail: trailChoices(settings?.tourProgress),
  }
}

/**
 * Guarda os dias em que houve transação criada, inclusive os de antes deste
 * recurso, e o acesso de hoje, se for uma visita. Devolve os dias guardados, ou null se a tabela ainda
 * não existe: num preview, ela só chega quando a migration vai para produção.
 */
async function saveDays(
  userId: string,
  visited: string | null,
  recorded: string[],
) {
  const find = () => prisma.activityDay.findMany({ where: { userId } })
  try {
    const saved = await find()
    const known = new Map(
      saved.map((row) => [row.day.toISOString().slice(0, 10), row.recorded]),
    )
    const pending = recorded.filter((day) => !known.get(day))
    const days = new Set(pending)
    if (visited && !known.has(visited)) days.add(visited)
    if (!days.size) return saved
    await prisma.activityDay.createMany({
      data: Array.from(days).map((day) => ({
        userId,
        day: fromDay(day),
      })),
      skipDuplicates: true,
    })
    if (pending.length)
      await prisma.activityDay.updateMany({
        where: { userId, day: { in: pending.map(fromDay) } },
        data: { recorded: true },
      })
    return await find()
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2021'
    )
      return null
    throw error
  }
}

async function countFacts(userId: string, today: string) {
  const month = fromDay(`${today.slice(0, 7)}-01`)
  const [categories, goals, invoices, [months], [caps], [tools]] = await Promise.all([
    prisma.category.count({ where: { userId, name: { not: UNCATEGORIZED } } }),
    prisma.savingsGoal.findMany({
      where: visibleGoals(userId),
      select: {
        userId: true,
        targetAmount: true,
        targetDate: true,
        deposits: {
          select: { amount: true, date: true, isYield: true, authorId: true },
        },
      },
    }),
    prisma.invoiceImport.count({ where: { userId } }),
    prisma.$queryRaw<{ blue: number }[]>`
      SELECT COUNT(*)::int AS blue FROM (
        SELECT 1 FROM "Transaction"
        WHERE "userId" = ${userId} AND "isActive" AND "date" < ${month}
        GROUP BY date_trunc('month', "date")
        HAVING SUM(amount) FILTER (WHERE type = 'income')
             > SUM(amount) FILTER (WHERE type = 'expanse')
      ) AS closed
    `,
    // só meses que o teto acompanhou do começo ao fim
    prisma.$queryRaw<{ kept: number }[]>`
      SELECT COUNT(*)::int AS kept FROM (
        SELECT 1 FROM "FinancialAssistant" a
        JOIN "Transaction" t ON t."categoryId" = a."categoryId"
          AND t."userId" = a."userId" AND t."isActive" AND t.type = 'expanse'
        WHERE a."userId" = ${userId} AND a.kind = 'CATEGORY_BUDGET' AND a.enabled
          AND t."date" >= date_trunc('month', a."createdAt") + interval '1 month'
          AND t."date" < ${month}
        GROUP BY a.id, a."limitCents", date_trunc('month', t."date")
        HAVING ROUND(SUM(t.amount)::numeric * 100) <= a."limitCents"
      ) AS kept
    `,
    // uma vez já basta para as ferramentas da trilha
    prisma.$queryRaw<
      Record<
        | 'flows'
        | 'scans'
        | 'limits'
        | 'searches'
        | 'chats'
        | 'alerts'
        | 'bills'
        | 'loans'
        | 'calls',
        number
      >[]
    >`
      SELECT
        (SELECT COUNT(DISTINCT type)::int FROM "Transaction"
          WHERE "userId" = ${userId} AND type IN ('income', 'expanse')) AS flows,
        (EXISTS (SELECT 1 FROM "Transaction"
            WHERE "userId" = ${userId} AND "receiptUrl" <> '')
          OR EXISTS (SELECT 1 FROM "InvoiceImport"
            WHERE "userId" = ${userId}))::int AS scans,
        EXISTS (SELECT 1 FROM "FinancialAssistant"
          WHERE "userId" = ${userId})::int AS limits,
        EXISTS (SELECT 1 FROM "CompanySearch"
          WHERE "userId" = ${userId} AND kind IN ('search', 'basket')
            AND outcome <> 'unavailable')::int AS searches,
        EXISTS (SELECT 1 FROM "AssistantConversation" c
          JOIN "AssistantMessage" m ON m."conversationId" = c.id
          WHERE c."userId" = ${userId} AND m.role = 'user')::int AS chats,
        (EXISTS (SELECT 1 FROM "WebPushSubscription"
            WHERE "userId" = ${userId})
          OR EXISTS (SELECT 1 FROM "BudgetNotificationPreference"
            WHERE "userId" = ${userId}
              AND COALESCE("emailEnabledAt", "smsEnabledAt", "whatsappEnabledAt") IS NOT NULL
          ))::int AS alerts,
        EXISTS (SELECT 1 FROM "Reminder"
          WHERE "userId" = ${userId} AND kind = 'payable')::int AS bills,
        EXISTS (SELECT 1 FROM "Reminder"
          WHERE "userId" = ${userId} AND kind = 'receivable')::int AS loans,
        EXISTS (SELECT 1 FROM "Reminder"
          WHERE "userId" = ${userId} AND kind = 'receivable'
            AND 'call' = ANY(channels))::int AS calls
    `,
  ])
  return {
    ...tools,
    categories,
    invoices,
    deposits: goals
      .flatMap((goal) =>
        goal.deposits.filter(
          ({ authorId }) => (authorId ?? goal.userId) === userId,
        ),
      )
      .filter(({ amount, isYield }) => amount > 0 && !isYield).length,
    goals: goals.filter(
      (goal) => summarizeGoal(goal, goal.deposits).isCompleted,
    ).length,
    blue: months.blue,
    cap: caps.kept,
  }
}

const findUnlocked = (userId: string) =>
  prisma.achievement.findMany({ where: { userId } })

/** Desbloqueia o que foi alcançado. Uma conquista ganha não se perde. */
async function unlock(
  userId: string,
  facts: Facts,
  saved: Awaited<ReturnType<typeof findUnlocked>>,
) {
  const known = new Set(saved.map(({ key }) => key))
  const fresh = reached(facts).filter((key) => !known.has(key))
  if (!fresh.length) return saved
  await prisma.achievement.createMany({
    data: fresh.map((key) => ({ userId, key })),
    skipDuplicates: true,
  })
  return findUnlocked(userId)
}

/**
 * Sequência, dias e conquistas. Chamar também conta como acesso de hoje, menos
 * com `visit: false`, para quem está fora do app.
 */
export async function getAchievements(
  userId: string,
  now = new Date(),
  { visit = true } = {},
) {
  const { today, timeZone, trail } = await todayOf(userId, now)
  const [created, counted] = await Promise.all([
    prisma.$queryRaw<{ day: string; count: number }[]>`
      SELECT to_char("createdAt" AT TIME ZONE 'UTC' AT TIME ZONE ${timeZone}, 'YYYY-MM-DD') AS day,
             COUNT(*)::int AS count
      FROM "Transaction" WHERE "userId" = ${userId} GROUP BY 1
    `,
    countFacts(userId, today),
  ])
  const saved = await saveDays(
    userId,
    visit ? today : null,
    created.map(({ day }) => day),
  )

  const counts = new Map(created.map(({ day, count }) => [day, count]))
  for (const { day, recorded } of saved ?? []) {
    const key = day.toISOString().slice(0, 10)
    // a transação foi apagada, mas o dia continua valendo
    if (recorded && !counts.has(key)) counts.set(key, 1)
  }
  const days = Array.from(counts, ([day, count]) => ({ day, count })).sort(
    (a, b) => a.day.localeCompare(b.day),
  )
  const streak = streakOf(counts.keys(), today)
  const earned = saved && (await findUnlocked(userId))
  const facts: Facts = {
    ...counted,
    streak: streak.best,
    records: created.reduce((sum, { count }) => sum + count, 0),
    access: saved?.length ?? days.length,
    trail: 0,
  }
  // um passo feito continua feito, mesmo que a pessoa apague o que criou
  facts.trail = mainStepsDone([
    ...(earned ?? []).map(({ key }) => key),
    ...reached(facts),
  ])
  const unlocked = earned && (await unlock(userId, facts, earned))
  const todayRow = saved?.find(
    ({ day }) => day.toISOString().slice(0, 10) === today,
  )
  const passed = new Set(reached(facts))

  return {
    today,
    streak,
    days,
    access: facts.access,
    achievements: ACHIEVEMENTS.map((item) => {
      const row = unlocked?.find(({ key }) => key === item.key)
      return {
        ...item,
        // sequência perdida recomeça do zero, mesmo que a melhor tenha sido longa
        value: Math.min(
          item.group === 'streak' ? streak.current : facts[item.group],
          item.target,
        ),
        unlocked: !!row || passed.has(item.key),
        unlockedAt: row ? toDay(row.unlockedAt, timeZone) : null,
      }
    }),
    /** Passos adiados e se o cartão do painel foi fechado. */
    trail,
    /** O que ainda não foi comemorado na tela. */
    celebrate: {
      streak: !!todayRow?.recorded && !todayRow.celebrated,
      achievements: (unlocked ?? [])
        .filter(({ celebrated }) => !celebrated)
        .map(({ key }) => key)
        .filter(isAchievementKey),
    },
  }
}
export type AchievementsData = Awaited<ReturnType<typeof getAchievements>>

/** Transações de um mês (AAAA-MM), pela data em que aconteceram. */
export async function getMonthTransactions(userId: string, month: string) {
  const start = fromDay(`${month}-01`)
  const end = new Date(
    Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1),
  )
  const rows = await prisma.transaction.findMany({
    where: { userId, isActive: true, date: { gte: start, lt: end } },
    orderBy: [{ date: 'asc' }, { createdAt: 'asc' }],
    select: {
      id: true,
      date: true,
      amount: true,
      type: true,
      description: true,
      categoryIcon: true,
      category: { select: { name: true } },
    },
  })
  return rows.map(({ date, category, ...row }) => ({
    ...row,
    day: date.toISOString().slice(0, 10),
    category: category.name,
  }))
}
export type MonthTransaction = Awaited<
  ReturnType<typeof getMonthTransactions>
>[number]
