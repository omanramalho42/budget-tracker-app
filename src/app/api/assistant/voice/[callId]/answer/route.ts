import { getTranslations } from 'next-intl/server'
import { answer } from '@/lib/assistant/answer'
import { voiceAnswerInput } from '@/lib/assistant/api'
import { saveTurns } from '@/lib/assistant/conversations'
import { spendCredit } from '@/lib/assistant/credits'
import { refundCredits } from '@/lib/billing-access'
import { sessionUserId } from '@/lib/assistant/session'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

/** A voz ouviu uma pergunta sobre finanças; o Claude diz o que responder. */
export async function POST(
  request: Request,
  { params }: { params: { callId: string } },
) {
  const t = await getTranslations('AssistantErrors')
  const fail = (error: string, status: number) =>
    Response.json({ error }, { status })

  const userId = await sessionUserId()
  if (!userId) return fail(t('userNotFound'), 401)
  const input = voiceAnswerInput.safeParse(
    await request.json().catch(() => null),
  )
  if (!input.success) return fail(t('invalidMessage'), 400)
  const call = await prisma.voiceCall.findFirst({
    where: { id: params.callId, userId, endedAt: null },
    select: {
      id: true,
      conversation: { select: { id: true, assistantId: true } },
    },
  })
  if (!call) return fail(t('conversationNotFound'), 404)

  const { turns, delegationId } = input.data
  const transactionRequestId =
    delegationId && turns.some(({ role }) => role === 'user')
      ? `${call.id}:${delegationId}`
      : undefined
  await saveTurns(call.conversation.id, turns, true)
  const charge = await spendCredit(userId)
  if (!charge) return fail(t('outOfCredits'), 402)
  try {
    let text = ''
    // a fala do Monny é gravada como foi dita, pela transcrição
    for await (const part of answer(userId, call.conversation, {
      voice: true,
      transactionRequestId,
    }))
      text += part
    return Response.json({ text })
  } catch (error) {
    console.error('Falha ao responder na chamada de voz.', error)
    await refundCredits(charge)
    return fail(t('couldntReachTheAssistantRightNow'), 502)
  }
}
