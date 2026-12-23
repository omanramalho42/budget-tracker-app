import 'server-only'
import {
  billingOverview,
  PlanAccessError,
  refundCredits,
  spendCredits,
} from '@/lib/billing-access'
import { featureCredits } from '@/lib/plan-catalog'

export type Credits = {
  remaining: number
  limit: number
  canUseVoice: boolean
  /** Renova todo mês, está no teste grátis ou ficou sem plano. */
  status: 'renews' | 'trial' | 'expired'
  /** Quando os créditos renovam ou o teste termina. */
  endsAt: string | null
}

/** Saldo do plano, o mesmo das leituras, do WhatsApp e do Economizar. */
export async function getCredits(userId: string): Promise<Credits> {
  const { access, remaining } = await billingOverview(userId)
  return {
    remaining,
    limit: access?.limit ?? 0,
    canUseVoice: access?.voice ?? false,
    status: !access ? 'expired' : access.plan === 'TRIAL' ? 'trial' : 'renews',
    endsAt: access?.end.toISOString() ?? null,
  }
}

/** Gasta um crédito. Devolve false, sem gastar, se eles acabaram. */
export async function spendCredit(userId: string) {
  try {
    await spendCredits(userId, featureCredits.chat)
    return true
  } catch (error) {
    if (error instanceof PlanAccessError) return false
    throw error
  }
}

/** Devolve o crédito de uma resposta que falhou. */
export const refundCredit = (userId: string) =>
  refundCredits(userId, featureCredits.chat)
