import { getTranslations } from 'next-intl/server'
import { voiceInput, type VoiceStart } from '@/lib/assistant/api'
import { openConversation } from '@/lib/assistant/conversations'
import { getCredits, spendCredit } from '@/lib/assistant/credits'
import { refundCredits } from '@/lib/billing-access'
import { sessionUserId } from '@/lib/assistant/session'
import {
  closeVoiceSession,
  finishCall,
  startVoiceSession,
} from '@/lib/assistant/voice'
import { inngest } from '@/lib/inngest/client'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

export async function POST(request: Request) {
  const t = await getTranslations('AssistantErrors')
  const fail = (error: string, status: number) =>
    Response.json({ error }, { status })

  const userId = await sessionUserId()
  if (!userId) return fail(t('userNotFound'), 401)
  const input = voiceInput.safeParse(await request.json().catch(() => null))
  if (!input.success) return fail(t('invalidMessage'), 400)
  // a voz é da OpenAI, e as respostas são do Claude
  if (!process.env.ANTHROPIC_API_KEY) {
    console.error('Voz indisponível: falta ANTHROPIC_API_KEY no servidor.')
    // sem ela o chat escrito também não responde
    return fail(t('aiChatIsUnavailableYouCan'), 503)
  }
  if (!process.env.OPENAI_API_KEY) {
    console.error('Voz indisponível: falta OPENAI_API_KEY no servidor.')
    return fail(t('voiceUnavailable'), 503)
  }
  if (!(await getCredits(userId)).canUseVoice)
    return fail(t('voiceNotInPlan'), 403)

  // uma chamada por vez
  const open = await prisma.voiceCall.findMany({
    where: { userId, endedAt: null },
    select: { id: true },
  })
  await Promise.all(open.map(({ id }) => finishCall(id)))

  const charge = await spendCredit(userId)
  if (!charge) return fail(t('outOfCredits'), 402)
  let sessionId: string | undefined
  let stage: 'conversation' | 'provider' | 'save' | 'meter' = 'conversation'
  try {
    const conversation = await openConversation(userId, input.data)
    if (!conversation) {
      await refundCredits(charge)
      return fail(t('conversationNotFound'), 404)
    }
    stage = 'provider'
    const { session, transport } = await startVoiceSession(
      userId,
      conversation.id,
      input.data.sdp,
    )
    sessionId = session.id
    stage = 'save'
    const call = await prisma.voiceCall.create({
      data: { userId, sessionId, conversationId: conversation.id },
    })
    // sem o medidor, ninguém cobraria nem encerraria a chamada
    stage = 'meter'
    await inngest.send({
      name: 'app/assistant.voice.started',
      data: { callId: call.id },
    })
    return Response.json({
      callId: call.id,
      conversationId: conversation.id,
      sdp: transport.sdp,
    } satisfies VoiceStart)
  } catch (error) {
    console.error('Falha ao abrir a chamada de voz.', { stage, error })
    await refundCredits(charge)
    if (sessionId) {
      await closeVoiceSession(sessionId)
      await prisma.voiceCall.updateMany({
        where: { sessionId },
        data: { endedAt: new Date() },
      })
    }
    if (stage === 'meter' && process.env.NODE_ENV === 'development')
      return fail(t('voiceWorkerUnavailable'), 503)
    return fail(t('couldntStartVoice'), 502)
  }
}
