import 'server-only'
import { prisma } from '@/lib/prisma'
import { nextRenewal, periodStart } from './credit-period'

export type Credits = {
  remaining: number
  limit: number
  canUseVoice: boolean
  renewsAt: string
}

async function renew(userId: string, now: Date) {
  await prisma.userUsage.updateMany({
    where: { userId, lastReset: { lt: periodStart(now) } },
    data: { aiGenerationsUsed: 0, lastReset: now },
  })
}

export async function getCredits(userId: string): Promise<Credits> {
  const now = new Date()
  await renew(userId, now)
  const usage = await prisma.userUsage.findUnique({ where: { userId } })
  const limit = usage?.aiLimit ?? 0
  return {
    remaining: Math.max(0, limit - (usage?.aiGenerationsUsed ?? 0)),
    limit,
    canUseVoice: usage?.canUseVoice ?? false,
    renewsAt: nextRenewal(now).toISOString(),
  }
}

/** Gasta um crédito. Devolve false, sem gastar, se eles acabaram. */
export async function spendCredit(userId: string) {
  await renew(userId, new Date())
  // a comparação no próprio UPDATE impede que dois pedidos gastem o último
  const { count } = await prisma.userUsage.updateMany({
    where: {
      userId,
      aiGenerationsUsed: { lt: prisma.userUsage.fields.aiLimit },
    },
    data: { aiGenerationsUsed: { increment: 1 } },
  })
  return count > 0
}

/** Devolve o crédito de uma resposta que falhou. */
export async function refundCredit(userId: string) {
  await prisma.userUsage.updateMany({
    where: { userId, aiGenerationsUsed: { gt: 0 } },
    data: { aiGenerationsUsed: { decrement: 1 } },
  })
}
