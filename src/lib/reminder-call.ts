import 'server-only'
import { Prisma } from '@prisma/client'

import { toLocale, type Language } from '@/i18n/config'
import { savedRegion } from '@/i18n/region'
import {
  currentAccess,
  loadBillingAccount,
  PlanAccessError,
  refundCredits,
  spendCredits,
} from '@/lib/billing-access'
import { verifiedNotificationContact } from '@/lib/budget-delivery'
import type { Turn } from '@/lib/assistant/transcript'
import {
  callGreeting,
  callInstructions,
  dayTalkInstructions,
  exampleReminder,
  GOODBYE_MS,
  TALK_MS,
  TALK_WRAP_UP,
} from '@/lib/call-script'
import { dayAhead, dayRecap, HISTORY_DAYS } from '@/lib/day-recap'
import { reminderDetail } from '@/lib/notices'
import { callConfig, canCall, endCall, placeCall } from '@/lib/phone-call'
import { featureCredits } from '@/lib/plan-catalog'
import { prisma } from '@/lib/prisma'
import { formatDay, parseDay, remainingAmount } from '@/lib/reminders'

const MAX_ITEMS = 3
/** De quanto em quanto tempo guarda a conversa durante a chamada. */
const SAVE_EVERY_MS = 5_000

export type CallAccess = 'admin' | 'deluxe' | null

/**
 * Pronta para esta pessoa. O admin testa assim que o tronco existe; os outros
 * esperam a liberação.
 */
export const callsOpen = (access: CallAccess) =>
  Boolean(callConfig()) &&
  (access === 'admin' || process.env.REMINDER_CALLS_RELEASED === '1')

/** Quem pode receber ligações: o admin e quem assina o Deluxe. */
export async function callAccess(
  userId: string,
  email: string | undefined,
): Promise<CallAccess> {
  const admin = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  if (admin && email?.toLowerCase() === admin) return 'admin'
  const access = await currentAccess(await loadBillingAccount(userId))
  return access?.plan === 'DELUXE' ? 'deluxe' : null
}

/**
 * `reminder`: o que vence hoje. `night`: conversa sobre o dia, no
 * horário marcado. `talk`: a mesma conversa, pedida no app.
 */
export type CallKind = 'reminder' | 'night' | 'talk'

const CREDITS: Record<CallKind | 'debtor', number> = {
  reminder: featureCredits.reminderCall,
  night: featureCredits.dayCall,
  talk: featureCredits.dayCall,
  debtor: featureCredits.reminderCall,
}

type Request = {
  userId: string
  kind: CallKind
  dedupeKey: string
  day: string
  test: boolean
}

/**
 * Liga uma vez e devolve o que ainda falta encerrar. A linha no banco vem antes
 * da ligação, então repetir esta etapa nunca liga de novo.
 */
export async function dialCall(request: Request) {
  const { userId, kind, dedupeKey, day, test } = request
  if (!callConfig()) return null
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: {
      clerkUserId: true,
      firstName: true,
      settings: { select: { language: true, country: true, currency: true } },
      budgetNotificationPreference: {
        select: { callEnabledAt: true, nightCallDays: true },
      },
      reminders: {
        where: { settledAt: null, pausedAt: null, dueDate: parseDay(day) },
        orderBy: { createdAt: 'asc' },
      },
    },
  })
  // pode ter pago ou desativado depois que a ligação entrou na fila
  const preference = user.budgetNotificationPreference
  const wanted =
    kind === 'talk' ||
    (kind === 'night'
      ? preference?.nightCallDays.includes(parseDay(day).getUTCDay())
      : preference?.callEnabledAt && user.reminders.length)
  if (!test && !wanted) return null
  const contact = await verifiedNotificationContact(user.clerkUserId)
  const access = await callAccess(userId, contact.email)
  if (
    !canCall(contact.phone) ||
    !access ||
    !callsOpen(access) ||
    (test && access !== 'admin')
  )
    return null

  const { phone } = contact
  const region = savedRegion(user.settings ?? { language: null, country: null })
  const { language } = region
  const name = user.firstName?.trim() ?? ''
  const reminders = () =>
    user.reminders.length
      ? reminderDetail(
          user.reminders.map((reminder) => ({
            kind: reminder.kind === 'receivable' ? 'receivable' : 'payable',
            stage: 'due',
            title: reminder.title,
            amount: remainingAmount(reminder),
            currency: reminder.currency,
            dueDate: formatDay(reminder.dueDate),
          })),
          language,
          toLocale(region),
          MAX_ITEMS,
        ).message
      : exampleReminder(language)

  return runCall({
    userId,
    kind,
    dedupeKey,
    access,
    phone,
    language,
    prepare: async () => ({
      instructions:
        kind === 'reminder'
          ? callInstructions(language, name, reminders())
          : dayTalkInstructions(
              language,
              name,
              await dayOf(userId, day, user.settings?.currency || 'BRL'),
            ),
      greeting: callGreeting(language, name),
    }),
  })
}

/**
 * Registra, cobra os créditos e disca, no máximo uma vez por `dedupeKey`. Quem
 * chama já conferiu a permissão de quem vai atender.
 */
export async function runCall({
  userId,
  kind,
  dedupeKey,
  access,
  phone,
  language,
  prepare,
}: {
  /** De quem são os créditos. */
  userId: string
  kind: CallKind | 'debtor'
  dedupeKey: string
  access: NonNullable<CallAccess>
  phone: string
  language: Language
  prepare: () => Promise<{ instructions: string; greeting: string }>
}) {
  let call
  try {
    call = await prisma.reminderCall.create({ data: { userId, kind, dedupeKey } })
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    )
      // a tentativa anterior caiu no meio: só falta garantir que desligou
      return prisma.reminderCall.findFirst({
        where: { dedupeKey, endedAt: null },
        select: { id: true, sessionId: true },
      })
    throw error
  }

  const end = (status: string, error?: string) =>
    prisma.reminderCall.update({
      where: { id: call.id },
      data: { status, error, endedAt: new Date() },
    })
  let charge
  try {
    if (access !== 'admin')
      charge = await spendCredits(userId, CREDITS[kind], call.id)
  } catch (error) {
    if (!(error instanceof PlanAccessError)) throw error
    await end('failed', 'no_credits')
    return null
  }

  // gravada durante a chamada: se a tarefa cair no meio, o que já foi dito fica
  let heard: Turn[] = []
  let savedAt = Date.now()
  let saving: Promise<unknown> = Promise.resolve()
  const saveHeard = () => {
    savedAt = Date.now()
    saving = saving
      .then(() =>
        prisma.reminderCall.update({
          where: { id: call.id },
          data: { transcript: heard },
        }),
      )
      .catch((error) => console.error('Falha ao guardar a conversa.', error))
  }

  let result
  try {
    result = await placeCall({
      userId,
      phone,
      language,
      ...(await prepare()),
      onSession: (sessionId) =>
        prisma.reminderCall.update({
          where: { id: call.id },
          data: { sessionId },
        }),
      ...((kind === 'talk' || kind === 'night') && {
        listening: {
          onTurns: (turns: Turn[]) => {
            heard = turns
            if (Date.now() - savedAt > SAVE_EVERY_MS) saveHeard()
          },
          wrapUp: { afterMs: TALK_MS - GOODBYE_MS, content: TALK_WRAP_UP },
        },
      }),
    })
  } catch (error) {
    console.error('Falha ao preparar a ligação.', error)
    result = { status: 'failed', error: 'unexpected' } as const
  }
  if (heard.length) saveHeard()
  await saving
  if (result.status === 'answered') {
    await prisma.reminderCall.update({
      where: { id: call.id },
      data: {
        status: 'answered',
        answeredAt: new Date(),
        ...(result.seconds !== null && { endedAt: new Date() }),
      },
    })
    return result.seconds === null
      ? { id: call.id, sessionId: result.sessionId }
      : null
  }
  await end(result.status, result.error)
  await refundCredits(charge)
  return null
}

/** O que o Monny precisa saber para conversar sobre o dia. */
async function dayOf(userId: string, day: string, currency: string) {
  const today = parseDay(day).getTime()
  const DAY_MS = 86_400_000
  const [entries, reminders] = await Promise.all([
    prisma.transaction.findMany({
      where: {
        userId,
        isActive: true,
        // um dia a mais de cada lado: o fuso é acertado no cálculo
        date: {
          gte: new Date(today - (HISTORY_DAYS + 1) * DAY_MS),
          lt: new Date(today + 2 * DAY_MS),
        },
      },
      select: {
        type: true,
        amount: true,
        date: true,
        description: true,
        category: { select: { name: true } },
        account: { select: { currency: true } },
      },
    }),
    prisma.reminder.findMany({
      where: { userId, settledAt: null, pausedAt: null },
    }),
  ])
  return {
    hoje: day,
    lancamentos_de_hoje: dayRecap(entries, day, currency),
    ...dayAhead(reminders, day),
  }
}

/** Desliga a chamada que passou do tempo e registra o custo da voz. */
export async function finishDial(id: string) {
  const call = await prisma.reminderCall.findUnique({ where: { id } })
  if (!call || call.endedAt) return
  if (call.sessionId) await endCall(call.userId, call.sessionId)
  await prisma.reminderCall.update({
    where: { id },
    data: {
      endedAt: new Date(),
      ...(call.status === 'calling' && {
        status: 'failed',
        error: 'interrupted',
      }),
    },
  })
}
