// Sem 'server-only': o navegador também usa, para explicar o motivo.
const DIGESTS = {
  plan: 'REMINDER_PLAN',
  limit: 'REMINDER_LIMIT',
} as const

type Reason = keyof typeof DIGESTS

export class ReminderError extends Error {
  // o Next esconde a mensagem do erro no navegador, mas mantém este código
  digest: string

  constructor(reason: Reason) {
    super(DIGESTS[reason])
    this.name = 'ReminderError'
    this.digest = DIGESTS[reason]
  }
}

/** Motivo de uma server action de lembretes recusada, ou null. */
export function reminderErrorReason(error: unknown): Reason | null {
  const digest = (error as { digest?: unknown } | null)?.digest
  if (digest === DIGESTS.plan) return 'plan'
  return digest === DIGESTS.limit ? 'limit' : null
}
