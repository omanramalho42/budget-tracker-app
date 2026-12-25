import 'server-only'
import { createHmac, randomUUID } from 'node:crypto'

import type { Region } from '@/i18n/config'
import { debtorConfirmationEmail } from '@/lib/debtor-emails'
import { withinLimit } from '@/lib/leads'
import { isMailConfigured, mailSender, transporter } from '@/lib/nodemailer'
import { prisma } from '@/lib/prisma'
import { inviterName } from '@/lib/reminders'

/** Limite por convite: o link não pode servir para encher a caixa de alguém. */
const MAX_CONFIRMATIONS = 3

const hashEmail = (email: string) =>
  createHmac('sha256', process.env.CLERK_SECRET_KEY ?? '')
    .update(email)
    .digest('hex')

const withReminder = {
  include: {
    reminder: {
      include: {
        user: { select: { firstName: true, lastName: true } },
      },
    },
  },
} as const

export const findInvite = (token: string) =>
  prisma.reminderInvite.findFirst({
    where: { token, reminder: { settledAt: null } },
    ...withReminder,
  })

/** Só quem recebeu o email conhece este código. */
export const findInviteByEmail = (emailToken: string) =>
  prisma.reminderInvite.findFirst({
    where: { emailToken, reminder: { settledAt: null } },
    ...withReminder,
  })

export type ConfirmationResult =
  | 'sent'
  | 'closed'
  | 'blocked'
  | 'tooMany'
  | 'failed'

/** Envia o pedido de confirmação ao endereço informado na página do convite. */
export async function requestConfirmation(
  token: string,
  { email, ip }: { email: string; ip: string },
  region: Region,
): Promise<ConfirmationResult> {
  const invite = await findInvite(token)
  if (!invite || invite.acceptedAt || invite.declinedAt) return 'closed'
  if (!(await withinLimit(ip))) return 'tooMany'
  const { userId, user } = invite.reminder
  const optedOut = await prisma.reminderOptOut.findUnique({
    where: { userId_emailHash: { userId, emailHash: hashEmail(email) } },
  })
  if (optedOut) return 'blocked'
  if (!isMailConfigured) return 'failed'

  // código novo a cada pedido: o que foi para outro endereço deixa de valer
  const emailToken = randomUUID()
  const open = { id: invite.id, acceptedAt: null, declinedAt: null }
  const { count } = await prisma.reminderInvite.updateMany({
    where: { ...open, confirmationsSent: { lt: MAX_CONFIRMATIONS } },
    data: {
      ...region,
      email,
      emailToken,
      confirmationsSent: { increment: 1 },
    },
  })
  if (!count) return 'tooMany'
  try {
    await transporter.sendMail({
      from: { name: 'Budget Tracker', address: mailSender },
      to: email,
      ...debtorConfirmationEmail({
        region,
        emailToken,
        name: inviterName(user),
      }),
    })
    return 'sent'
  } catch (error) {
    console.error('Falha ao enviar a confirmação do convite', error)
    await prisma.reminderInvite.updateMany({
      where: { ...open, emailToken },
      data: { email: null, confirmationsSent: { decrement: 1 } },
    })
    return 'failed'
  }
}

/** Recusa na página do convite. Depois do aceite, só pelo email. */
export async function declineInvite(token: string) {
  await prisma.reminderInvite.updateMany({
    where: { token, acceptedAt: null, declinedAt: null },
    data: { declinedAt: new Date(), email: null },
  })
}

export async function acceptInvite(emailToken: string) {
  await prisma.reminderInvite.updateMany({
    where: {
      emailToken,
      email: { not: null },
      acceptedAt: null,
      declinedAt: null,
      reminder: { settledAt: null },
    },
    data: { acceptedAt: new Date() },
  })
}

/** Para este lembrete e os próximos da mesma conta. Repetir não é erro. */
export async function stopDebtorEmails(emailToken: string) {
  const invite = await prisma.reminderInvite.findUnique({
    where: { emailToken },
    select: { email: true, reminder: { select: { userId: true } } },
  })
  if (!invite?.email) return
  const { userId } = invite.reminder
  const { email } = invite
  const emailHash = hashEmail(email)
  await prisma.$transaction([
    prisma.reminderOptOut.upsert({
      where: { userId_emailHash: { userId, emailHash } },
      create: { userId, emailHash },
      update: {},
    }),
    // os outros lembretes que a mesma conta já tinha para este endereço
    prisma.reminderInvite.updateMany({
      where: { email, reminder: { userId } },
      data: { declinedAt: new Date(), email: null },
    }),
  ])
}
