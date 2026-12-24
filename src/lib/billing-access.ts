import 'server-only'
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { PLAN_ERROR_DIGEST } from '@/lib/plan-error'
import { nextRenewal, periodStart } from '@/lib/assistant/credit-period'
import { PLAN_CONFIG } from '@/lib/plan-limit'
import { hasOpenSubscription } from '@/lib/duplicate-subscriptions'
import { paidCreditWindow, plans, trialCredits, trialDays } from '@/lib/plan-catalog'

export class PlanAccessError extends Error {
  // o Next esconde a mensagem do erro no navegador, mas mantém este código
  digest: string

  constructor(public reason: 'expired' | 'credits') {
    super(reason === 'expired'
      ? 'Seu acesso às ferramentas pagas terminou. Escolha um plano em Ajustes.'
      : 'Você não tem créditos suficientes para esta operação.')
    this.name = 'PlanAccessError'
    this.digest = PLAN_ERROR_DIGEST[reason]
  }
}

export function loadBillingAccount(userId: string, db: Prisma.TransactionClient = prisma) {
  return db.billingAccount.findUnique({ where: { userId } }).then(async (account) => {
    if (account) return account
    const user = await db.user.findUniqueOrThrow({ where: { id: userId }, select: { createdAt: true } })
    // duas leituras ao mesmo tempo, no primeiro acesso, não podem se chocar
    await db.billingAccount.createMany({
      data: { userId, trialStartedAt: user.createdAt }, skipDuplicates: true,
    })
    return db.billingAccount.findUniqueOrThrow({ where: { userId } })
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

/**
 * Acesso liberado pelo papel da conta (dono do app ou limite dado à mão), que
 * não depende de assinatura. Os créditos renovam no dia 1º.
 */
async function grantedAccess(userId: string, now: Date, db: Prisma.TransactionClient) {
  const usage = await db.userUsage.findUnique({
    where: { userId }, select: { aiLimit: true, canUseVoice: true },
  })
  if (!usage || usage.aiLimit <= PLAN_CONFIG.USER.aiLimit) return null
  return { plan: 'GRANT' as const, limit: usage.aiLimit, start: periodStart(now),
    end: nextRenewal(now), scope: 'grant', voice: usage.canUseVoice }
}

/** Acesso em vigor: a assinatura paga, o acesso liberado ou o teste grátis. */
export async function currentAccess(account: Account, now = new Date(), db: Prisma.TransactionClient = prisma) {
  const access = entitlement(account, now)
  if (access && access.plan !== 'TRIAL') return { ...access, voice: true }
  return (await grantedAccess(account.userId, now, db)) ?? (access && { ...access, voice: false })
}

export async function requirePlanAccess(userId: string) {
  const access = await currentAccess(await loadBillingAccount(userId))
  if (!access) throw new PlanAccessError('expired')
  return access
}

/** Vantagens só de assinantes (ou acesso liberado): o teste grátis não inclui. */
export async function isSubscriber(userId: string) {
  const access = await currentAccess(await loadBillingAccount(userId))
  return !!access && access.plan !== 'TRIAL'
}

export async function billingOverview(userId: string) {
  const account = await loadBillingAccount(userId)
  const access = await currentAccess(account)
  const used = access ? await prisma.creditWindow.findUnique({
    where: { userId_scope_startsAt: { userId, scope: access.scope, startsAt: access.start } },
    select: { used: true },
  }) : null
  return { account, access, remaining: access ? Math.max(0, access.limit - (used?.used ?? 0)) : 0 }
}

/** Assinatura que já existe na Stripe: com ela, nada é vendido de novo. */
export async function ownedPlan(userId: string) {
  const account = await loadBillingAccount(userId)
  return account.plan && hasOpenSubscription(account)
    ? { plan: account.plan, pending: account.subscriptionStatus !== 'active' }
    : null
}

/** Cobrança feita, para devolver ao mesmo mês que a pagou. */
export type Charge = { userId: string; scope: string; startsAt: Date; cost: number }

/** Não devolve cobrança quando `operationId` já tinha sido cobrado. */
export async function spendCredits(
  userId: string,
  cost: number,
  operationId?: string,
): Promise<Charge | undefined> {
  if (!Number.isSafeInteger(cost) || cost <= 0) throw new Error('Quantidade de créditos inválida.')
  return prisma.$transaction(async (tx) => {
    // Serialize charges for the same account, including retries from queued jobs.
    const billing = await loadBillingAccount(userId, tx)
    await tx.$queryRaw`SELECT "userId" FROM "BillingAccount" WHERE "userId" = ${userId} FOR UPDATE`
    const account = await tx.billingAccount.findUniqueOrThrow({ where: { userId: billing.userId } })
    const access = await currentAccess(account, new Date(), tx)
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
    return { ...key, cost }
  })
}

/**
 * Devolve os créditos de algo que falhou. Nunca lança, para não esconder o erro
 * que levou à devolução.
 */
export async function refundCredits(charge: Charge | undefined) {
  if (!charge) return
  const { cost, ...window } = charge
  try {
    await prisma.creditWindow.updateMany({
      where: { ...window, used: { gte: cost } },
      data: { used: { decrement: cost } },
    })
  } catch (error) {
    console.error('Falha ao devolver créditos', error)
  }
}
