import 'server-only'
import OpenAI from 'openai'
import { SidebandWS } from 'openai/resources/live/sideband/ws'

import type { Language } from '@/i18n/config'
import { recordVoiceUsage } from '@/lib/ai-usage'
import { VOICE_MODEL, VOICES } from '@/lib/assistant/config'
import { closeVoiceSession } from '@/lib/assistant/voice'
import {
  followCall,
  RING_MS,
  TALK_MS,
  WATCH_MS,
  WRAP_UP,
  type Listening,
} from '@/lib/call-script'

const SOCKET_TIMEOUT_MS = 8_000

/** Tronco SIP da Twilio por onde a OpenAI liga. */
export function callConfig() {
  const domain = process.env.TWILIO_SIP_TRUNK_DOMAIN?.trim()
    .replace(/^sips?:/i, '')
    .replace(/:5061$/, '')
  const username = process.env.TWILIO_SIP_USERNAME?.trim()
  const password = process.env.TWILIO_SIP_PASSWORD?.trim()
  const from = process.env.TWILIO_VOICE_FROM?.trim()
  if (
    !process.env.OPENAI_API_KEY ||
    !domain ||
    !/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i.test(domain) ||
    !username ||
    !password ||
    !from ||
    !/^\+[1-9]\d{6,14}$/.test(from)
  )
    return null
  return { domain, username, password, from }
}

/** Só celulares e fixos do Brasil: o preço muda muito em cada país. */
export const canCall = (phone: string | undefined): phone is string =>
  /^\+55\d{10,11}$/.test(phone ?? '')

export type CallResult =
  /** `seconds` nulo: a pessoa ainda está falando e falta encerrar. */
  | { status: 'answered'; sessionId: string; seconds: number | null }
  | { status: 'missed' | 'failed'; error?: string }

/**
 * Disca uma vez e acompanha o começo. Quem chama já conferiu a permissão e o
 * telefone, e grava a sessão em `onSession`, para poder desligar se cair no meio.
 */
export async function placeCall({
  userId,
  phone,
  language,
  instructions,
  greeting,
  onSession,
  listening,
}: {
  /** De quem é o custo da voz. */
  userId: string
  phone: string
  language: Language
  instructions: string
  greeting: string
  onSession: (sessionId: string) => Promise<unknown>
  /** Fica até o limite da conversa, em vez de só no começo, para ouvir tudo. */
  listening?: Listening
}): Promise<CallResult> {
  const config = callConfig()
  if (!config || !canCall(phone))
    return { status: 'failed', error: 'not_ready' }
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
            instructions,
            audio: { output: { voice: VOICES[language] } },
            delegation: { type: 'client' },
            safety_identifier: userId,
          },
          transport: {
            type: 'sip',
            destination: phone,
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
    const socket = new SidebandWS(client, { session_id: sessionId })
    socket.on('transport.failed', ({ session_id: failedSessionId, error }) => {
      const sipStatus = error.message.match(
        /\bSIP(?:\/2\.0)?(?: status| response| code)?[ :]+([3456]\d{2})\b/i,
      )?.[1]
      console.error('Falha no transporte SIP do Monny.', {
        sessionId: failedSessionId,
        code: error.code,
        sipStatus,
      })
    })
    const following = followCall(socket, greeting, {
      ringMs: RING_MS,
      watchMs: listening ? TALK_MS : WATCH_MS,
      listening,
    })
    await onSession(sessionId)
    const progress = await following
    if (progress.status === 'answered') {
      if (progress.seconds !== null)
        await recordVoiceUsage(userId, VOICE_MODEL, progress.seconds)
      return { ...progress, sessionId }
    }
    await hangUp(client, sessionId)
    if (progress.status === 'failed') return progress
    return {
      status: 'missed',
      error: progress.rang ? undefined : 'no_ringing',
    }
  } catch (error) {
    console.error(
      'Falha na ligação do Monny.',
      error instanceof OpenAI.APIError
        ? {
            sessionId,
            code: error.code,
            status: error.status,
            requestId: error.requestID,
          }
        : { sessionId, name: error instanceof Error ? error.name : 'unknown' },
    )
    if (sessionId) await hangUp(client, sessionId)
    return {
      status: 'failed',
      error:
        error instanceof OpenAI.APIError
          ? `openai_${error.code ?? error.status ?? 'connection'}`
          : 'unexpected',
    }
  }
}

const hangUp = (client: OpenAI, sessionId: string) =>
  // já desligou: não há o que encerrar
  client.live.sessions.hangup(sessionId).catch(() => undefined)

/** Pede a despedida antes do limite, para a ligação não acabar no meio da frase. */
export function wrapUpCall(sessionId: string) {
  return new Promise<void>((resolve) => {
    const socket = new SidebandWS(
      new OpenAI(),
      { session_id: sessionId },
      { handshakeTimeout: SOCKET_TIMEOUT_MS },
    )
    const finish = () => {
      clearTimeout(timer)
      resolve()
    }
    const timer = setTimeout(() => {
      socket.close()
      finish()
    }, SOCKET_TIMEOUT_MS)
    socket.on('session.instructions.appended', () => socket.close())
    // a pessoa já desligou
    socket.on('error', finish)
    socket.on('close', finish)
    socket.send({
      type: 'session.instructions.append',
      delegation_id: null,
      content: WRAP_UP,
    })
  })
}

/** Desliga e registra o custo da voz. Devolve a duração, se informada. */
export async function endCall(userId: string, sessionId: string) {
  const seconds = await closeVoiceSession(sessionId)
  await hangUp(new OpenAI(), sessionId)
  if (seconds) await recordVoiceUsage(userId, VOICE_MODEL, seconds)
  return seconds
}
