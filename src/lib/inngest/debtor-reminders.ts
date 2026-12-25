import { z } from 'zod'

import { savedRegion } from '@/i18n/region'
import { debtorReminderEmail } from '@/lib/debtor-emails'
import { inngest } from '@/lib/inngest/client'
import { isMailConfigured, mailSender, transporter } from '@/lib/nodemailer'
import { prisma } from '@/lib/prisma'
import {
  inviterName,
  parseDay,
  remainingAmount,
  REMINDER_TIME_ZONE,
  todayIn,
} from '@/lib/reminders'

const PAGE = 50
const DEBTOR_REMINDER_EVENT = 'app/debtor.reminder.requested'

const requestSchema = z.object({
  inviteId: z.string().uuid(),
  day: z.string(),
})

/** Aceitou, não pediu para parar, ainda falta pagar e o combinado é hoje. */
const dueOn = (day: string) => ({
  email: { not: null },
  acceptedAt: { not: null },
  declinedAt: null,
  OR: [{ sentFor: null }, { sentFor: { not: parseDay(day) } }],
  reminder: { kind: 'receivable', settledAt: null, dueDate: parseDay(day) },
})

/**
 * Às 9h, uma hora depois dos avisos do dono do lembrete, que assim pode marcar
 * como recebido antes de o email sair.
 */
export const remindDebtors = inngest.createFunction(
  {
    id: 'remind-debtors',
    triggers: { cron: `TZ=${REMINDER_TIME_ZONE} 0 9 * * *` },
    concurrency: { limit: 1 },
  },
  async ({ event, step }) => {
    const day = todayIn(REMINDER_TIME_ZONE, new Date(event.ts ?? Date.now()))
    let cursor: string | null = null
    let page = 0
    do {
      const after: string | null = cursor
      const ids: string[] = await step.run(`find-invites-${page}`, () =>
        invitesToRemind(day, after),
      )
      if (ids.length)
        await step.sendEvent(
          `request-emails-${page}`,
          ids.map((inviteId) => ({
            name: DEBTOR_REMINDER_EVENT,
            data: { inviteId, day },
          })),
        )
      cursor = ids.length === PAGE ? ids[PAGE - 1] : null
      page++
    } while (cursor)
  },
)

export async function invitesToRemind(day: string, after: string | null) {
  const invites = await prisma.reminderInvite.findMany({
    where: { ...(after ? { id: { gt: after } } : {}), ...dueOn(day) },
    orderBy: { id: 'asc' },
    take: PAGE,
    select: { id: true },
  })
  return invites.map(({ id }) => id)
}

export const sendDebtorReminder = inngest.createFunction(
  {
    id: 'send-debtor-reminder',
    triggers: { event: DEBTOR_REMINDER_EVENT },
    concurrency: { limit: 1, key: 'event.data.inviteId' },
  },
  async ({ event, step }) => {
    const { inviteId, day } = requestSchema.parse(event.data)
    const sent = await step.run('send-email', () => emailDebtor(inviteId, day))
    // em outra etapa: se só ela falhar, o email não sai de novo
    if (sent)
      await step.run('save-date', async () => {
        await prisma.reminderInvite.updateMany({
          where: { id: inviteId },
          data: { sentFor: parseDay(day) },
        })
      })
  },
)

/** Confere tudo de novo na hora: a pessoa pode ter pago ou pedido para parar. */
export async function emailDebtor(inviteId: string, day: string) {
  // o texto fala em hoje: uma fila atrasada não pode enviar amanhã
  if (day !== todayIn(REMINDER_TIME_ZONE)) return false
  const invite = await prisma.reminderInvite.findFirst({
    where: { id: inviteId, ...dueOn(day) },
    include: {
      reminder: {
        include: { user: { select: { firstName: true, lastName: true } } },
      },
    },
  })
  if (!invite?.email) return false
  if (!isMailConfigured) throw new Error('Envio de email não configurado.')
  const { reminder } = invite
  await transporter.sendMail({
    from: { name: 'Budget Tracker', address: mailSender },
    to: invite.email,
    ...debtorReminderEmail({
      region: savedRegion(invite),
      emailToken: invite.emailToken,
      name: inviterName(reminder.user),
      amount: remainingAmount(reminder),
      currency: reminder.currency,
      dueDate: reminder.dueDate,
    }),
  })
  return true
}
