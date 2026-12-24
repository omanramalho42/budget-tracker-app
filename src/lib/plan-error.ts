// Sem 'server-only': o navegador também usa, para explicar a falta de créditos.
export const PLAN_ERROR_DIGEST = {
  expired: 'PLAN_EXPIRED',
  credits: 'PLAN_CREDITS',
} as const

export type PlanErrorReason = keyof typeof PLAN_ERROR_DIGEST

/** Motivo do plano para um erro vindo de uma server action, ou null. */
export function planErrorReason(error: unknown): PlanErrorReason | null {
  const digest = (error as { digest?: unknown } | null)?.digest
  if (digest === PLAN_ERROR_DIGEST.expired) return 'expired'
  if (digest === PLAN_ERROR_DIGEST.credits) return 'credits'
  return null
}
