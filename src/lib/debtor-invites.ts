import 'server-only'
import { createHmac, randomUUID } from 'node:crypto'

import type { Region } from '@/i18n/config'
import { debtorConfirmationEmail } from '@/lib/debtor-emails'
import { smsSender } from '@/lib/budget-delivery'
import { withinLimit } from '@/lib/leads'
import { canText, sendSmsConfirmation } from '@/lib/debtor-sms'
import { isMailConfigured, mailSender, transporter } from '@/lib/nodemailer'
import { prisma } from '@/lib/prisma'
import { debtorCallsOpen, reminderAccess } from '@/lib/reminder-access'
import { inviterName, type DebtorChannel } from '@/lib/reminders'

/** Limite por convite: o link não pode servir para encher a caixa de alguém. */
const MAX_CONFIRMATIONS = 3

const hashContact = (contact: string) =>
  createHmac('sha256', process.env.CLERK_SECRET_KEY ?? '')
    .update(contact)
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

/** Só quem recebeu o email ou SMS conhece este código. */
export const findInviteByEmail = (emailToken: string) =>
  prisma.reminderInvite.findFirst({
    where: { emailToken, reminder: { settledAt: null } },
    ...withReminder,
  })

/** Os que a pessoa confirma por um link. No WhatsApp, a mensagem dela já basta. */
export type ConfirmedChannel = Exclude<DebtorChannel, 'whatsapp'>

const noContact = { email: null, sms: null, call: null }

export type ConfirmationResult =
  | 'sent'
  | 'closed'
  | 'blocked'
  | 'tooMany'
  | 'failed'

/** Envia o pedido de confirmação ao contato informado na página do convite. */
export async function requestConfirmation(
  token: string,
  { channel, to, ip }: { channel: ConfirmedChannel; to: string; ip: string },
  region: Region,
): Promise<ConfirmationResult> {
  const invite = await findInvite(token)
  if (!invite || invite.acceptedAt || invite.declinedAt) return 'closed'
  const { userId, user, channels } = invite.reminder
  const access = await reminderAccess(userId)
  if (
    !channels.includes(channel) ||
    !access ||
    (channel === 'call' && !debtorCallsOpen(access))
  )
    return 'closed'
  if (!(await withinLimit(ip))) return 'tooMany'
  const optedOut = await prisma.reminderOptOut.findUnique({
    where: { userId_emailHash: { userId, emailHash: hashContact(to) } },
  })
  if (optedOut) return 'blocked'
  // a ligação também é confirmada por SMS: só quem tem o celular aceita
  if (channel === 'email' ? !isMailConfigured : !smsSender() || !canText(to))
    return 'failed'

  // código novo a cada pedido: o que foi para outro contato deixa de valer
  const emailToken = randomUUID()
  const open = { id: invite.id, acceptedAt: null, declinedAt: null }
  const { count } = await prisma.reminderInvite.updateMany({
    where: { ...open, confirmationsSent: { lt: MAX_CONFIRMATIONS } },
    data: {
      ...region,
      ...noContact,
      [channel]: to,
      emailToken,
      confirmationsSent: { increment: 1 },
    },
  })
  if (!count) return 'tooMany'
  try {
    const recipient = { region, emailToken, name: inviterName(user) }
    if (channel !== 'email')
      await sendSmsConfirmation(
        { to, ...recipient },
        channel === 'call' ? 'confirmCall' : 'confirm',
      )
    else
      await transporter.sendMail({
        from: { name: 'Budget Tracker', address: mailSender },
        to,
        ...debtorConfirmationEmail(recipient),
      })
    return 'sent'
  } catch (error) {
    console.error('Falha ao enviar a confirmação do convite', error)
    await prisma.reminderInvite.updateMany({
      where: { ...open, emailToken },
      data: { [channel]: null, confirmationsSent: { decrement: 1 } },
    })
    return 'failed'
  }
}

/** Recusa na página do convite. Depois do aceite, só pelo email ou SMS. */
export async function declineInvite(token: string) {
  await prisma.reminderInvite.updateMany({
    where: { token, acceptedAt: null, declinedAt: null },
    data: { declinedAt: new Date(), ...noContact },
  })
}

export async function acceptInvite(emailToken: string) {
  await prisma.reminderInvite.updateMany({
    where: {
      emailToken,
      OR: Object.keys(noContact).map((channel) => ({
        [channel]: { not: null },
      })),
      acceptedAt: null,
      declinedAt: null,
      reminder: { settledAt: null },
    },
    data: { acceptedAt: new Date() },
  })
}

/** Para este lembrete e os próximos da mesma conta. Repetir não é erro. */
export async function stopDebtorReminders(emailToken: string) {
  const invite = await prisma.reminderInvite.findUnique({
    where: { emailToken },
    select: {
      email: true,
      sms: true,
      call: true,
      reminder: { select: { userId: true } },
    },
  })
  const contact = invite?.email ?? invite?.sms ?? invite?.call
  if (!invite || !contact) return
  const { userId } = invite.reminder
  const emailHash = hashContact(contact)
  await prisma.$transaction([
    prisma.reminderOptOut.upsert({
      where: { userId_emailHash: { userId, emailHash } },
      create: { userId, emailHash },
      update: {},
    }),
    // os outros lembretes que a mesma conta já tinha para este contato
    prisma.reminderInvite.updateMany({
      where: {
        OR: Object.keys(noContact).map((channel) => ({ [channel]: contact })),
        reminder: { userId },
      },
      data: { declinedAt: new Date(), ...noContact },
    }),
  ])
}
