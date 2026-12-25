import 'server-only'

import { nextStatuses } from '@/lib/debtor-status'
import { prisma } from '@/lib/prisma'
import type { DebtorChannel } from '@/lib/reminders'

/** Registra o lembrete e devolve o id, sem nada de quem recebe. */
export async function logDebtorMessage({
  dedupeKey,
  userId,
  channel,
  status,
  error = null,
}: {
  dedupeKey: string
  userId: string
  channel: Exclude<DebtorChannel, 'call'>
  status: 'sending' | 'sent' | 'failed'
  error?: string | null
}) {
  const { id } = await prisma.debtorMessage.upsert({
    where: { dedupeKey },
    create: { dedupeKey, userId, channel, status, error },
    update: { channel, status, error },
    select: { id: true },
  })
  return id
}

export const failDebtorMessage = (id: string, error: string) =>
  prisma.debtorMessage
    .updateMany({ where: { id }, data: { status: 'failed', error } })
    // o painel fica sem a falha, mas o envio segue a regra dele
    .catch((reason) => console.error('Falha ao registrar o lembrete.', reason))

/** Situação avisada pela Twilio. Os avisos podem chegar fora de ordem. */
export async function updateDebtorMessage(
  id: string,
  twilioStatus: string | undefined,
  errorCode: string | undefined,
) {
  const change = nextStatuses(twilioStatus)
  if (!change) return
  await prisma.debtorMessage.updateMany({
    where: { id, status: { in: change.from } },
    data: {
      status: change.to,
      error:
        change.to === 'failed'
          ? `twilio_${/^\d{1,6}$/.test(errorCode ?? '') ? errorCode : 'unknown'}`
          : null,
    },
  })
}
