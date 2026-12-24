import type { PlanErrorReason } from '@/lib/plan-error'
import type { Texts } from './texts'

/** Resposta a quem ficou sem plano ou sem créditos, com o link dos planos. */
export function planLimitReply(
  t: Texts,
  reason: PlanErrorReason,
  { webhookUrl }: { webhookUrl: string },
) {
  // o app responde no mesmo endereço em que recebe o webhook
  const link = new URL('/planos', webhookUrl).href
  return reason === 'expired' ? t.planExpired(link) : t.planCredits(link)
}
