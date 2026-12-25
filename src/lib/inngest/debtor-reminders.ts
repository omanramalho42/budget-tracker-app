import { createTranslator } from 'next-intl'
import { z } from 'zod'

import { MESSAGES } from '@/i18n/messages'
import { savedRegion } from '@/i18n/region'
import { dialDebtor } from '@/lib/debtor-call'
import { debtorReminderEmail } from '@/lib/debtor-emails'
import { logDebtorMessage } from '@/lib/debtor-log'
import { sendDebtorSms } from '@/lib/debtor-sms'
import { sendDebtorWhatsApp } from '@/lib/debtor-whatsapp'
import { inngest } from '@/lib/inngest/client'
import { limitCall } from '@/lib/inngest/reminder-calls'
import { isMailConfigured, mailSender, transporter } from '@/lib/nodemailer'
import { prisma } from '@/lib/prisma'
import { remindersAllowed } from '@/lib/reminder-access'
import {
  DEBTOR_CHANNELS,
  dueHour,
  hourIn,
  inviterName,
  parseDay,
  remainingAmount,
  REMINDER_TIME_ZONE,
  todayIn,
} from '@/lib/reminders'

const PAGE = 50
const DEBTOR_REMINDER_EVENT = 'app/debtor.reminder.requested'
const DEBTOR_CALL_EVENT = 'app/debtor.call.requested'

const requestSchema = z.object({
  inviteId: z.string().uuid(),
  day: z.string(),
})

/**
 * Aceitou, não pediu para parar nem avisou que pagou, ainda está em aberto, sem
 * pausa e com o canal ativo, o combinado é hoje e a hora chegou. Quem aceita depois dela recebe na próxima.
 */
const dueOn = (day: string) => ({
  acceptedAt: { not: null },
  declinedAt: null,
  paidClaimedAt: null,
  AND: [
    {
      OR: DEBTOR_CHANNELS.map((channel) => ({
        [channel]: { not: null },
        reminder: {
          channels: { has: channel },
          hour: { lte: dueHour(channel, hourIn(REMINDER_TIME_ZONE)) },
        },
      })),
    },
    { OR: [{ sentFor: null }, { sentFor: { not: parseDay(day) } }] },
  ],
  reminder: {
    kind: 'receivable',
    settledAt: null,
    pausedAt: null,
    dueDate: parseDay(day),
  },
})

/**
 * De hora em hora. O dono do lembrete é avisado uma hora antes e pode marcar como
 * recebido antes de ele sair.
 */
export const remindDebtors = inngest.createFunction(
  {
    id: 'remind-debtors',
    triggers: { cron: `TZ=${REMINDER_TIME_ZONE} 0 8-21 * * *` },
    concurrency: { limit: 1 },
  },
  async ({ event, step }) => {
    const day = todayIn(REMINDER_TIME_ZONE, new Date(event.ts ?? Date.now()))
    let cursor: string | null = null
    let page = 0
    do {
      const after: string | null = cursor
      const due: { id: string; call: boolean }[] = await step.run(`find-invites-${page}`, () =>
        invitesToRemind(day, after),
      )
      if (due.length)
        await step.sendEvent(
          `request-emails-${page}`,
          due.map(({ id, call }) => ({
            name: call ? DEBTOR_CALL_EVENT : DEBTOR_REMINDER_EVENT,
            data: { inviteId: id, day },
          })),
        )
      cursor = due.length === PAGE ? due[PAGE - 1].id : null
      page++
    } while (cursor)
  },
)

export async function invitesToRemind(day: string, after: string | null) {
  const invites = await prisma.reminderInvite.findMany({
    where: { ...(after ? { id: { gt: after } } : {}), ...dueOn(day) },
    orderBy: { id: 'asc' },
    take: PAGE,
    select: { id: true, call: true },
  })
  return invites.map(({ id, call }) => ({ id, call: call !== null }))
}

export const sendDebtorReminder = inngest.createFunction(
  {
    id: 'send-debtor-reminder',
    triggers: { event: DEBTOR_REMINDER_EVENT },
    concurrency: { limit: 1, key: 'event.data.inviteId' },
  },
  async ({ event, step }) => {
    const { inviteId, day } = requestSchema.parse(event.data)
    const sent = await step.run('send-email', () => remindDebtor(inviteId, day))
    // em outra etapa: se só ela falhar, o lembrete não sai de novo
    if (sent)
      await step.run('save-date', async () => {
        await markSent(inviteId, day)
      })
  },
)

const markSent = (inviteId: string, day: string) =>
  prisma.reminderInvite.updateMany({
    where: { id: inviteId },
    data: { sentFor: parseDay(day) },
  })

/** Uma tentativa no dia: se a pessoa não atender, o Monny não insiste. */
export const callDebtor = inngest.createFunction(
  {
    id: 'call-debtor',
    triggers: { event: DEBTOR_CALL_EVENT },
    // o tronco da Twilio começa com uma ligação nova por segundo
    throttle: { limit: 1, period: '1s' },
    concurrency: { limit: 5 },
    checkpointing: false,
  },
  async ({ event, step }) => {
    const { inviteId, day } = requestSchema.parse(event.data)
    const open = await step.run('dial', () => dialInvite(inviteId, day))
    await step.run('save-date', async () => {
      await markSent(inviteId, day)
    })
    if (open) await limitCall(step, open)
  },
)

export const dialInvite = async (inviteId: string, day: string) =>
  // uma fila atrasada não pode ligar no dia seguinte
  day === todayIn(REMINDER_TIME_ZONE)
    ? dialDebtor(inviteId, day, dueOn(day))
    : null

/** Confere tudo de novo na hora: a pessoa pode ter pago ou pedido para parar. */
export async function remindDebtor(inviteId: string, day: string) {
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
  if (!invite) return false
  const { reminder } = invite
  if (!(await remindersAllowed(reminder.userId))) return false
  const region = savedRegion(invite)
  const name = inviterName(reminder.user)
  const message = {
    userId: reminder.userId,
    dedupeKey: `${inviteId}:${day}`,
  }
  if (invite.whatsapp || invite.sms) {
    const save = (sentFor: Date | null, where = {}) =>
      prisma.reminderInvite.updateMany({
        where: { id: inviteId, ...where },
        data: { sentFor },
      })
    const channel = invite.whatsapp ? 'whatsapp' : 'sms'
    const mark = {
      claim: async () => {
        const { count } = await save(parseDay(day), dueOn(day))
        if (!count) return null
        try {
          return await logDebtorMessage({
            ...message,
            channel,
            status: 'sending',
          })
        } catch (error) {
          // nada saiu ainda: sem desfazer, a pessoa ficaria sem o lembrete
          await save(invite.sentFor)
          throw error
        }
      },
      release: () => save(invite.sentFor),
    } as const
    if (invite.whatsapp) {
      const { language } = region
      const t = createTranslator({
        locale: language,
        messages: MESSAGES[language],
        namespace: 'DebtorInvite',
      })
      await sendDebtorWhatsApp(
        { to: invite.whatsapp, language, name: name || t('someoneInText') },
        mark,
      )
    } else if (invite.sms)
      await sendDebtorSms(
        { to: invite.sms, region, emailToken: invite.emailToken, name },
        mark,
      )
    // já marcado, antes de enviar
    return false
  }
  if (!invite.email) return false
  if (!isMailConfigured) throw new Error('Envio de email não configurado.')
  // sem o registro o lembrete vale do mesmo jeito: falhar aqui o repetiria
  const log = (status: 'sent' | 'failed', error?: string) =>
    logDebtorMessage({ ...message, channel: 'email', status, error }).catch(
      (reason) => console.error('Falha ao registrar o lembrete.', reason),
    )
  try {
    await transporter.sendMail({
      from: { name: 'Budget Tracker', address: mailSender },
      to: invite.email,
      ...debtorReminderEmail({
        region,
        emailToken: invite.emailToken,
        token: invite.token,
        name,
        amount: remainingAmount(reminder),
        currency: reminder.currency,
        dueDate: reminder.dueDate,
      }),
    })
  } catch (error) {
    await log('failed', 'email')
    throw error
  }
  await log('sent')
  return true
}
