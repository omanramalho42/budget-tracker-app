import 'server-only'
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { paidCreditWindow, plans, trialCredits, trialDays } from '@/lib/plan-catalog'

export class PlanAccessError extends Error {
  constructor(public reason: 'expired' | 'credits') {
    super(reason === 'expired'
      ? 'Seu acesso às ferramentas pagas terminou. Escolha um plano em Ajustes.'
      : 'Você não tem créditos suficientes para esta operação.')
    this.name = 'PlanAccessError'
  }
}

export function loadBillingAccount(userId: string, db: Prisma.TransactionClient = prisma) {
  return db.billingAccount.findUnique({ where: { userId } }).then(async (account) => {
    if (account) return account
    const user = await db.user.findUniqueOrThrow({ where: { id: userId }, select: { createdAt: true } })
    return db.billingAccount.upsert({
      where: { userId },
      create: { userId, trialStartedAt: user.createdAt },
      update: {},
    })
  })
}

type Account = Awaited<ReturnType<typeof loadBillingAccount>>

export function entitlement(account: Account, now = new Date()) {
  if (account.subscriptionStatus === 'active' && account.plan && account.paidStartedAt &&
      account.paidThrough && account.paidThrough > now) {
    return { plan: account.plan, limit: plans[account.plan].credits,
      ...paidCreditWindow(account.paidStartedAt, now), scope: account.stripeSubscriptionId ?? 'paid' }
  }
  const end = new Date(account.trialStartedAt.getTime() + trialDays * 86_400_000)
  if (!account.stripeSubscriptionId && now < end) {
    return { plan: 'TRIAL' as const, limit: trialCredits, start: account.trialStartedAt, end, scope: 'trial' }
  }
  return null
}

export async function requirePlanAccess(userId: string) {
  const access = entitlement(await loadBillingAccount(userId))
  if (!access) throw new PlanAccessError('expired')
  return access
}

export async function billingOverview(userId: string) {
  const account = await loadBillingAccount(userId)
  const access = entitlement(account)
  const used = access ? await prisma.creditWindow.findUnique({
    where: { userId_scope_startsAt: { userId, scope: access.scope, startsAt: access.start } },
    select: { used: true },
  }) : null
  return { account, access, remaining: access ? Math.max(0, access.limit - (used?.used ?? 0)) : 0 }
}

export async function spendCredits(userId: string, cost: number, operationId?: string) {
  if (!Number.isSafeInteger(cost) || cost <= 0) throw new Error('Quantidade de créditos inválida.')
  await prisma.$transaction(async (tx) => {
    // Serialize charges for the same account, including retries from queued jobs.
    const billing = await loadBillingAccount(userId, tx)
    await tx.$queryRaw`SELECT "userId" FROM "BillingAccount" WHERE "userId" = ${userId} FOR UPDATE`
    const account = await tx.billingAccount.findUniqueOrThrow({ where: { userId: billing.userId } })
    const access = entitlement(account)
    if (!access) throw new PlanAccessError('expired')
    if (operationId && await tx.creditDebit.findUnique({
      where: { userId_operationId: { userId, operationId } },
      select: { operationId: true },
    })) return
    if (access.limit < cost) throw new PlanAccessError('credits')

    const key = { userId, scope: access.scope, startsAt: access.start }
    await tx.creditWindow.upsert({ where: { userId_scope_startsAt: key }, create: key, update: {} })
    const debit = await tx.creditWindow.updateMany({
      where: { ...key, used: { lte: access.limit - cost } },
      data: { used: { increment: cost } },
    })
    if (debit.count === 0) throw new PlanAccessError('credits')
    if (operationId) await tx.creditDebit.create({ data: { userId, operationId } })
  })
}
