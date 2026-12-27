import { randomUUID } from 'node:crypto'
import { getTranslations } from 'next-intl/server'
import { answer } from '@/lib/assistant/answer'
import { chatInput, type ChatEvent } from '@/lib/assistant/api'
import {
  openConversation,
  saveAnswer,
  saveTurns,
} from '@/lib/assistant/conversations'
import { spendCredit } from '@/lib/assistant/credits'
import { refundCredits } from '@/lib/billing-access'
import type { FoundReceipt } from '@/lib/receipt-photo-store'
import type { Draft } from '@/lib/assistant/reminder-tool'
import type { PurchaseDraft } from '@/lib/services/purchase-agent'
import { sessionUserId } from '@/lib/assistant/session'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

export async function POST(request: Request) {
  const t = await getTranslations('AssistantErrors')
  const fail = (error: string, status: number) =>
    Response.json({ error }, { status })

  const userId = await sessionUserId()
  if (!userId) return fail(t('userNotFound'), 401)
  const input = chatInput.safeParse(await request.json().catch(() => null))
  if (!input.success) return fail(t('invalidMessage'), 400)
  if (!process.env.ANTHROPIC_API_KEY) {
    console.error('Chat indisponível: falta ANTHROPIC_API_KEY no servidor.')
    return fail(t('aiChatIsUnavailableYouCan'), 503)
  }

  const { text } = input.data
  const charge = await spendCredit(userId)
  if (!charge) return fail(t('outOfCredits'), 402)

  let conversation
  try {
    conversation = await openConversation(userId, input.data)
    if (conversation)
      await saveTurns(conversation.id, [{ role: 'user', content: text }], false)
  } catch (error) {
    await refundCredits(charge)
    throw error
  }
  if (!conversation) {
    await refundCredits(charge)
    return fail(t('conversationNotFound'), 404)
  }
  const { id: conversationId, assistantId } = conversation

  const encoder = new TextEncoder()
  const body = new ReadableStream({
    async start(controller) {
      // quem fecha a página não perde a resposta: ela termina e fica gravada
      const send = (event: ChatEvent) => {
        try {
          controller.enqueue(encoder.encode(JSON.stringify(event) + '\n'))
        } catch {}
      }
      send({ type: 'start', conversationId })
      let content = ''
      const drafts: Draft[] = []
      const receipts: FoundReceipt[] = []
      const purchases: PurchaseDraft[] = []
      try {
        for await (const part of answer(
          userId,
          { id: conversationId, assistantId },
          {
            voice: false,
            drafts,
            receipts,
            purchases,
            transactionRequestId: randomUUID(),
          },
        )) {
          content += part
          send({ type: 'text', text: part })
        }
        await saveAnswer(
          conversationId,
          content,
          drafts,
          receipts,
          purchases,
        )
        send({ type: 'done' })
      } catch (error) {
        console.error('Falha ao responder no chat do assistente.', error)
        await refundCredits(charge)
        send({ type: 'error', error: t('couldntReachTheAssistantRightNow') })
      }
      try {
        controller.close()
      } catch {}
    },
  })
  return new Response(body, {
    headers: {
      'Content-Type': 'application/x-ndjson; charset=utf-8',
      'Cache-Control': 'private, no-store',
    },
  })
}
