import 'server-only'
import { Prisma } from '@prisma/client'
import { z } from 'zod'
import { aiFeatures } from '@/lib/ai-usage'
import { plans, type PaidPlan } from '@/lib/plan-catalog'
import { prisma } from '@/lib/prisma'
import type { AdminUsersSchema } from '@/schema/admin'

// Só contagens, custos e assinaturas do app. Valores, descrições e contas dos usuários não saem
// daqui, e as consultas recentes não dizem de quem são.

export const PAGE_SIZE = 25
const TIME_ZONE = 'America/Sao_Paulo'

const dayFormat = new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE })

/** Os últimos `period` dias no Brasil, do mais antigo até hoje. */
export function daysOf(period: number) {
  const today = Date.parse(dayFormat.format(new Date()))
  return Array.from({ length: period }, (_, index) =>
    new Date(today - (period - 1 - index) * 86_400_000)
      .toISOString()
      .slice(0, 10),
  )
}

/** Meia-noite no Brasil, que não tem mais horário de verão. */
export const startOf = (days: string[]) => new Date(`${days[0]}T00:00:00-03:00`)

const pairsSchema = z
  .array(z.object({ asked: z.string(), matched: z.string().nullable() }))
  .catch([])

type PlanRow = {
  plan: PaidPlan
  active: number
  /** Ativas que já foram canceladas e não vão renovar. */
  ending: number
  /** Valor mensal das que vão renovar. */
  monthlyCents: number
  started: number
  canceled: number
  refunds: number
  refundedCents: number
}

export async function getAdminOverview(period: number) {
  const days = daysOf(period)
  const since = startOf(days)
  const createdAt = { gte: since }
  const [
    users,
    newUsers,
    transactions,
    activeUsers,
    features,
    unpriced,
    daily,
    companyOutcomes,
    choices,
    priceOutcomes,
    priceTotals,
    recent,
    subscriptions,
    duplicates,
    latestCanceled,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { createdAt } }),
    prisma.transaction.count({ where: { createdAt } }),
    prisma.user.count({
      where: {
        OR: [
          { transactions: { some: { createdAt } } },
          { aiUsages: { some: { createdAt } } },
        ],
      },
    }),
    prisma.aiUsage.groupBy({
      by: ['feature'],
      where: { createdAt },
      _count: { _all: true },
      _sum: { inputTokens: true, outputTokens: true, costUsd: true },
      orderBy: { _count: { feature: 'desc' } },
    }),
    prisma.aiUsage.count({ where: { createdAt, costUsd: null } }),
    prisma.$queryRaw<{ day: string; uses: number }[]>`
      select to_char("createdAt" at time zone 'UTC' at time zone ${TIME_ZONE},
        'YYYY-MM-DD') as day, count(*)::int as uses
      from "AiUsage" where "createdAt" >= ${since} group by 1`,
    prisma.companySearch.groupBy({
      by: ['outcome'],
      where: { createdAt, kind: 'company' },
      _count: { _all: true },
    }),
    prisma.companySearch.groupBy({
      by: ['accepted'],
      where: { createdAt, kind: 'company', suggestedCategory: { not: null } },
      _count: { _all: true },
    }),
    prisma.companySearch.groupBy({
      by: ['outcome'],
      where: { createdAt, kind: { not: 'company' } },
      _count: { _all: true },
    }),
    prisma.companySearch.aggregate({
      where: { createdAt, kind: { not: 'company' } },
      _sum: { asked: true, matched: true },
    }),
    prisma.companySearch.findMany({
      where: { createdAt },
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: {
        id: true,
        createdAt: true,
        kind: true,
        cnpj: true,
        outcome: true,
        suggestedCategory: true,
        accepted: true,
        asked: true,
        matched: true,
        pairs: true,
      },
    }),
    prisma.$queryRaw<PlanRow[]>`
      select plan::text as plan,
        count(*) filter (where status = 'active')::int as active,
        count(*) filter (where status = 'active' and "endsAt" is not null)::int
          as ending,
        coalesce(sum("amountCents"::float8 / months)
          filter (where status = 'active' and "endsAt" is null), 0)::float8
          as "monthlyCents",
        count(*) filter (where "startedAt" >= ${since})::int as started,
        count(*) filter (where "canceledAt" >= ${since})::int as canceled,
        count(*) filter (where "refundedAt" >= ${since} and "refundedCents" > 0)::int
          as refunds,
        coalesce(sum("refundedCents") filter (where "refundedAt" >= ${since}), 0)
          ::float8 as "refundedCents"
      from "PlanSubscription" group by 1 order by 1 desc`,
    prisma.planSubscription.groupBy({
      by: ['refundedAt'],
      where: { duplicate: true },
      _count: { _all: true },
    }),
    prisma.planSubscription.findMany({
      where: { canceledAt: { gte: since } },
      orderBy: { canceledAt: 'desc' },
      take: 20,
      select: {
        id: true,
        plan: true,
        startedAt: true,
        canceledAt: true,
        endsAt: true,
        refundedCents: true,
        duplicate: true,
        billing: { select: { user: { select: { email: true } } } },
      },
    }),
  ])

  const usesOn = new Map(daily.map(({ day, uses }) => [day, uses]))
  const byOutcome = (rows: typeof companyOutcomes) => {
    const count = (outcome: string) =>
      rows.find((row) => row.outcome === outcome)?._count._all ?? 0
    return {
      total: rows.reduce((sum, row) => sum + row._count._all, 0),
      found: count('found'),
      notFound: count('not_found'),
      unavailable: count('unavailable'),
    }
  }
  const choice = (accepted: boolean | null) =>
    choices.find((row) => row.accepted === accepted)?._count._all ?? 0

  return {
    users: { total: users, new: newUsers, active: activeUsers },
    transactions,
    ai: {
      uses: features.reduce((sum, row) => sum + row._count._all, 0),
      costUsd: features.reduce((sum, row) => sum + (row._sum.costUsd ?? 0), 0),
      /** Chamadas sem custo conhecido, que ficam fora da soma. */
      unpriced,
      daily: days.map((day) => ({ day, uses: usesOn.get(day) ?? 0 })),
      features: features.map((row) => ({
        name: aiFeatures[row.feature as keyof typeof aiFeatures] ?? row.feature,
        uses: row._count._all,
        tokens: (row._sum.inputTokens ?? 0) + (row._sum.outputTokens ?? 0),
        costUsd: row._sum.costUsd ?? 0,
      })),
    },
    companies: {
      ...byOutcome(companyOutcomes),
      accepted: choice(true),
      rejected: choice(false),
    },
    prices: {
      ...byOutcome(priceOutcomes),
      asked: priceTotals._sum.asked ?? 0,
      matched: priceTotals._sum.matched ?? 0,
    },
    subscriptions: {
      plans: subscriptions.map((row) => ({
        ...row,
        label: plans[row.plan].label,
      })),
      /** Cobranças em dobro, de todo o histórico: devolvidas e ainda por devolver. */
      duplicates: {
        settled: duplicates.reduce((sum, row) => sum + (row.refundedAt ? row._count._all : 0), 0),
        pending: duplicates.reduce((sum, row) => sum + (row.refundedAt ? 0 : row._count._all), 0),
      },
      canceled: latestCanceled.map(({ billing, plan, ...row }) => ({
        ...row,
        plan: plans[plan].label,
        email: billing.user.email,
        startedAt: row.startedAt.toISOString(),
        canceledAt: row.canceledAt!.toISOString(),
        endsAt: row.endsAt?.toISOString() ?? null,
      })),
    },
    recent: recent.map(({ createdAt, pairs, ...row }) => ({
      ...row,
      createdAt: createdAt.toISOString(),
      pairs: pairsSchema.parse(pairs ?? []),
    })),
  }
}

const orders = {
  ai: Prisma.sql`"aiUses" desc`,
  transactions: Prisma.sql`transactions desc`,
  recent: Prisma.sql`"lastActivity" desc nulls last`,
}

type UserRow = {
  id: string
  name: string
  email: string
  createdAt: Date
  transactions: number
  totalTransactions: number
  aiUses: number
  tokens: number
  costUsd: number
  lastActivity: Date | null
}

export async function getAdminUsers({
  period,
  q,
  sort,
  page,
}: z.output<typeof AdminUsersSchema>) {
  const since = startOf(daysOf(period))
  // % e _ digitados na busca valem como texto
  const pattern = `%${q.replace(/[\\%_]/g, '\\$&')}%`
  const where = Prisma.sql`
    concat_ws(' ', u."firstName", u."lastName") ilike ${pattern}
    or u.email ilike ${pattern}`
  const [rows, [{ total }]] = await Promise.all([
    prisma.$queryRaw<UserRow[]>`
      select u.id, concat_ws(' ', u."firstName", u."lastName") as name,
        u.email, u."createdAt",
        coalesce(t.recent, 0)::int as transactions,
        coalesce(t.total, 0)::int as "totalTransactions",
        coalesce(a.uses, 0)::int as "aiUses",
        coalesce(a.tokens, 0)::float8 as tokens,
        coalesce(a.cost, 0)::float8 as "costUsd",
        greatest(t.last, a.last) as "lastActivity"
      from "User" u
      left join (
        select "userId", count(*) as total, max("createdAt") as last,
          count(*) filter (where "createdAt" >= ${since}) as recent
        from "Transaction" group by 1
      ) t on t."userId" = u.id
      left join (
        select "userId", max("createdAt") as last,
          count(*) filter (where "createdAt" >= ${since}) as uses,
          sum("inputTokens" + "outputTokens")
            filter (where "createdAt" >= ${since}) as tokens,
          sum("costUsd") filter (where "createdAt" >= ${since}) as cost
        from "AiUsage" group by 1
      ) a on a."userId" = u.id
      where ${where}
      order by ${orders[sort]}, u."createdAt" desc, u.id
      limit ${PAGE_SIZE} offset ${(page - 1) * PAGE_SIZE}`,
    prisma.$queryRaw<[{ total: number }]>`
      select count(*)::int as total from "User" u where ${where}`,
  ])
  return {
    total,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    users: rows.map(({ createdAt, lastActivity, ...row }) => ({
      ...row,
      createdAt: createdAt.toISOString(),
      lastActivity: lastActivity?.toISOString() ?? null,
    })),
  }
}

export type AdminOverview = Awaited<ReturnType<typeof getAdminOverview>>
export type AdminUsers = Awaited<ReturnType<typeof getAdminUsers>>
