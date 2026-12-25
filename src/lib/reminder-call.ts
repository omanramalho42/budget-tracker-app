import 'server-only'
import { Prisma } from '@prisma/client'
import OpenAI from 'openai'
import { SidebandWS } from 'openai/resources/live/sideband/ws'

import { toLocale } from '@/i18n/config'
import { savedRegion } from '@/i18n/region'
import { recordVoiceUsage } from '@/lib/ai-usage'
import { VOICE_MODEL, VOICES } from '@/lib/assistant/config'
import { closeVoiceSession } from '@/lib/assistant/voice'
import {
  currentAccess,
  loadBillingAccount,
  PlanAccessError,
  refundCredits,
  spendCredits,
} from '@/lib/billing-access'
import { verifiedNotificationContact } from '@/lib/budget-delivery'
import {
  callGreeting,
  callInstructions,
  exampleReminder,
  followCall,
  RING_MS,
} from '@/lib/call-script'
import { reminderDetail } from '@/lib/notices'
import { featureCredits } from '@/lib/plan-catalog'
import { prisma } from '@/lib/prisma'
import { formatDay, parseDay, remainingAmount } from '@/lib/reminders'

/** Cabe em uma requisição de 60 s, com folga para abrir a ligação. */
const WATCH_MS = 40_000
const MAX_ITEMS = 3

/** Tronco SIP da Twilio por onde a OpenAI liga. */
export function callConfig() {
  const domain = process.env.TWILIO_SIP_TRUNK_DOMAIN?.trim()
  const username = process.env.TWILIO_SIP_USERNAME?.trim()
  const password = process.env.TWILIO_SIP_PASSWORD?.trim()
  const from = process.env.TWILIO_VOICE_FROM?.trim()
  if (!process.env.OPENAI_API_KEY || !domain || !username || !password || !from)
    return null
  return { domain, username, password, from }
}

/** Só celulares e fixos do Brasil: o preço muda muito em cada país. */
export const canCall = (phone: string | undefined): phone is string =>
  /^\+55\d{10,11}$/.test(phone ?? '')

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

type Request = {
  userId: string
  dedupeKey: string
  day: string
  test: boolean
}

/**
 * Liga uma vez e devolve o que ainda falta encerrar. A linha no banco vem antes
 * da ligação, então repetir esta etapa nunca liga de novo.
 */
export async function dialReminder(request: Request) {
  const { userId, dedupeKey, day, test } = request
  const config = callConfig()
  if (!config) return null
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: {
      clerkUserId: true,
      firstName: true,
      settings: { select: { language: true, country: true } },
      budgetNotificationPreference: { select: { callEnabledAt: true } },
      reminders: {
        where: { settledAt: null, dueDate: parseDay(day) },
        orderBy: { createdAt: 'asc' },
      },
    },
  })
  // pode ter pago ou desativado depois que a ligação entrou na fila
  if (!test && !user.budgetNotificationPreference?.callEnabledAt) return null
  if (!test && !user.reminders.length) return null
  const contact = await verifiedNotificationContact(user.clerkUserId)
  const access = await callAccess(userId, contact.email)
  if (
    !canCall(contact.phone) ||
    !access ||
    !callsOpen(access) ||
    (test && access !== 'admin')
  )
    return null

  let call
  try {
    call = await prisma.reminderCall.create({ data: { userId, dedupeKey } })
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    )
      // a tentativa anterior caiu no meio: só falta garantir que desligou
      return prisma.reminderCall.findFirst({
        where: { dedupeKey, endedAt: null },
        select: { id: true },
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
      charge = await spendCredits(userId, featureCredits.reminderCall, call.id)
  } catch (error) {
    if (!(error instanceof PlanAccessError)) throw error
    await end('failed', 'no_credits')
    return null
  }

  const region = savedRegion(user.settings ?? { language: null, country: null })
  const name = user.firstName?.trim() ?? ''
  const reminders = user.reminders.length
    ? reminderDetail(
        user.reminders.map((reminder) => ({
          kind: reminder.kind === 'receivable' ? 'receivable' : 'payable',
          stage: 'due',
          title: reminder.title,
          amount: remainingAmount(reminder),
          currency: reminder.currency,
          dueDate: formatDay(reminder.dueDate),
        })),
        region.language,
        toLocale(region),
        MAX_ITEMS,
      ).message
    : exampleReminder(region.language)

  // repetir a criação poderia fazer uma segunda ligação
  const client = new OpenAI({ timeout: 15_000, maxRetries: 0 })
  let sessionId: string | undefined
  try {
    // o SDK ainda só descreve o transporte do navegador
    const { session } = await client.post<{ session: { id: string } }>(
      '/live/sessions',
      {
        body: {
          session: {
            model: VOICE_MODEL,
            instructions: callInstructions(region.language, name, reminders),
            audio: { output: { voice: VOICES[region.language] } },
            delegation: { type: 'client' },
            safety_identifier: userId,
          },
          transport: {
            type: 'sip',
            destination: contact.phone,
            trunk: {
              provider_url: `sips:${config.domain}:5061`,
              auth: {
                type: 'digest',
                username: config.username,
                password: config.password,
              },
              caller_number: config.from,
            },
          },
        },
      },
    )
    sessionId = session.id
    // conecta antes de gravar: os eventos antigos só ficam por 3 segundos
    const following = followCall(
      new SidebandWS(client, { session_id: sessionId }),
      callGreeting(region.language, name),
      { ringMs: RING_MS, watchMs: WATCH_MS },
    )
    await prisma.reminderCall.update({
      where: { id: call.id },
      data: { sessionId },
    })
    const progress = await following
    if (progress.status === 'answered') {
      const answered = await prisma.reminderCall.update({
        where: { id: call.id },
        data: {
          status: 'answered',
          answeredAt: new Date(),
          ...(progress.seconds !== null && { endedAt: new Date() }),
        },
      })
      if (progress.seconds === null) return { id: answered.id }
      await recordVoiceUsage(userId, VOICE_MODEL, progress.seconds)
      return null
    }
    await hangUp(client, sessionId)
    await end(
      progress.status,
      progress.status === 'failed' ? progress.error : undefined,
    )
  } catch (error) {
    console.error('Falha na ligação de lembrete.', error)
    if (sessionId) await hangUp(client, sessionId)
    await end(
      'failed',
      error instanceof OpenAI.APIError
        ? `openai_${error.code ?? error.status ?? 'connection'}`
        : 'unexpected',
    )
  }
  await refundCredits(charge)
  return null
}

const hangUp = (client: OpenAI, sessionId: string) =>
  // já desligou: não há o que encerrar
  client.live.sessions.hangup(sessionId).catch(() => undefined)

/** Desliga a chamada que passou do tempo e registra o custo da voz. */
export async function endReminderCall(id: string) {
  const call = await prisma.reminderCall.findUnique({ where: { id } })
  if (!call || call.endedAt) return
  const seconds = call.sessionId
    ? await closeVoiceSession(call.sessionId)
    : null
  if (call.sessionId) await hangUp(new OpenAI(), call.sessionId)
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
  if (seconds) await recordVoiceUsage(call.userId, VOICE_MODEL, seconds)
}
