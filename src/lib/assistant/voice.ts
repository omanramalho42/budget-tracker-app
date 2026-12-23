import 'server-only'
import OpenAI from 'openai'
import { SidebandWS } from 'openai/resources/live/sideband/ws'
import { getRegion } from '@/i18n/region'
import { recordVoiceUsage } from '@/lib/ai-usage'
import { prisma } from '@/lib/prisma'
import { VOICE_MODEL, VOICES } from './config'
import { recentTurns, saveTurns } from './conversations'
import { voiceInstructions } from './prompt'
import type { Turn } from './transcript'

const CLOSE_TIMEOUT_MS = 8_000

/** Abre a sessão de voz e devolve a resposta SDP para o navegador. */
export async function startVoiceSession(
  userId: string,
  conversationId: string,
  sdp: string,
) {
  const [{ language }, history] = await Promise.all([
    getRegion(),
    recentTurns(conversationId),
  ])
  const client = new OpenAI({ timeout: 20_000, maxRetries: 0 })
  return client.live.create({
    session: {
      model: VOICE_MODEL,
      instructions: voiceInstructions(language),
      audio: { output: { voice: VOICES[language] } },
      delegation: { type: 'client' },
      // a voz continua de onde a conversa parou
      input: history.slice(-20).map(({ role, content }) =>
        role === 'user'
          ? {
              role,
              content: [{ type: 'input_text', text: content.slice(0, 600) }],
            }
          : {
              role,
              content: [{ type: 'output_text', text: content.slice(0, 600) }],
            },
      ),
      // o navegador não pode trocar as instruções nem as regras da sessão
      client: {
        data_channel: {
          allowed_client_events: ['session.commentary.append', 'session.close'],
        },
      },
      safety_identifier: userId,
    },
    transport: { type: 'webrtc', sdp },
  })
}

/** Encerra a sessão na OpenAI. Devolve os segundos cobrados, se informados. */
export function closeVoiceSession(sessionId: string) {
  return new Promise<number | null>((resolve) => {
    const socket = new SidebandWS(
      new OpenAI(),
      { session_id: sessionId },
      { handshakeTimeout: CLOSE_TIMEOUT_MS },
    )
    let seconds: number | null = null
    const finish = () => {
      clearTimeout(timer)
      resolve(seconds)
    }
    const timer = setTimeout(() => {
      socket.close()
      finish()
    }, CLOSE_TIMEOUT_MS)
    socket.on('session.closed', ({ usage }) => {
      seconds = usage.seconds
      socket.close()
      finish()
    })
    // a sessão já terminou, porque a pessoa desligou ou fechou a página
    socket.on('error', finish)
    socket.on('close', finish)
    socket.send({ type: 'session.close' })
  })
}

/** Grava o que faltava, encerra a sessão e registra o custo, uma vez só. */
export async function finishCall(callId: string, turns: Turn[] = []) {
  const { count } = await prisma.voiceCall.updateMany({
    where: { id: callId, endedAt: null },
    data: { endedAt: new Date() },
  })
  if (!count) return
  const call = await prisma.voiceCall.findUniqueOrThrow({
    where: { id: callId },
  })
  await saveTurns(call.conversationId, turns, true)
  const elapsed = (Date.now() - call.startedAt.getTime()) / 1000
  const seconds = (await closeVoiceSession(call.sessionId)) ?? elapsed
  await recordVoiceUsage(call.userId, VOICE_MODEL, seconds)
}
