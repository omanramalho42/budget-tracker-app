import { syncInput } from '@/lib/assistant/api'
import { saveTurns } from '@/lib/assistant/conversations'
import { getCredits } from '@/lib/assistant/credits'
import { sessionUserId } from '@/lib/assistant/session'
import { finishCall } from '@/lib/assistant/voice'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'
export const maxDuration = 30

/** Sinal de vida da chamada: grava as falas novas e, no fim, encerra. */
export async function POST(
  request: Request,
  { params }: { params: { callId: string } },
) {
  const userId = await sessionUserId()
  if (!userId) return new Response(null, { status: 401 })
  const input = syncInput.safeParse(await request.json().catch(() => null))
  if (!input.success) return new Response(null, { status: 400 })
  const { turns, end } = input.data

  const call = await prisma.voiceCall.findFirst({
    where: { id: params.callId, userId },
  })
  if (!call) return new Response(null, { status: 404 })
  if (!call.endedAt) {
    if (end) await finishCall(call.id, turns)
    else {
      await saveTurns(call.conversationId, turns, true)
      await prisma.voiceCall.update({
        where: { id: call.id },
        data: { lastSeenAt: new Date() },
      })
    }
  }
  return Response.json({
    active: !end && !call.endedAt,
    credits: await getCredits(userId),
  })
}
