import { randomUUID } from 'node:crypto'
import { getTranslations } from 'next-intl/server'
import { answer } from '@/lib/assistant/answer'
import { chatAudioInput, chatInput, type ChatEvent } from '@/lib/assistant/api'
import {
  openConversation,
  saveAnswer,
  saveReaction,
  saveTurns,
} from '@/lib/assistant/conversations'
import { MAX_AUDIO_TEXT_LENGTH } from '@/lib/assistant/config'
import { spendCredit } from '@/lib/assistant/credits'
import { refundCredits } from '@/lib/billing-access'
import { featureCredits } from '@/lib/plan-catalog'
import type { FoundReceipt } from '@/lib/receipt-photo-store'
import type { Draft } from '@/lib/assistant/reminder-tool'
import type { PurchaseDraft } from '@/lib/services/purchase-agent'
import { sessionUserId } from '@/lib/assistant/session'
import {
  audioTypes,
  baseMediaType,
  MAX_AUDIO_BYTES,
} from '@/lib/whatsapp-assistant/audio'
import { transcribeAudio } from '@/lib/whatsapp-assistant/transcribe'
import { getRegion } from '@/i18n/region'

export const dynamic = 'force-dynamic'
// a transcrição de um áudio vem antes da resposta
export const maxDuration = 90

/** A mensagem escrita (JSON) ou gravada (formulário). Null se for inválida. */
async function readMessage(request: Request) {
  if (!request.headers.get('content-type')?.startsWith('multipart/form-data')) {
    const { data } = chatInput.safeParse(await request.json().catch(() => null))
    return data && { ...data, audio: null }
  }
  const form = await request.formData().catch(() => null)
  const audio = form?.get('audio')
  if (!form || !(audio instanceof File)) return null
  if (
    !audio.size ||
    audio.size > MAX_AUDIO_BYTES ||
    !audioTypes.has(baseMediaType(audio.type))
  )
    return null
  const { data } = chatAudioInput.safeParse({
    conversationId: form.get('conversationId') ?? undefined,
    assistantId: form.get('assistantId') ?? undefined,
  })
  return data && { ...data, audio }
}

export async function POST(request: Request) {
  const t = await getTranslations('AssistantErrors')
  const fail = (error: string, status: number) =>
    Response.json({ error }, { status })

  const userId = await sessionUserId()
  if (!userId) return fail(t('userNotFound'), 401)
  const input = await readMessage(request)
  if (!input) return fail(t('invalidMessage'), 400)
  if (!process.env.ANTHROPIC_API_KEY) {
    console.error('Chat indisponível: falta ANTHROPIC_API_KEY no servidor.')
    return fail(t('aiChatIsUnavailableYouCan'), 503)
  }

  if (input.audio && !process.env.OPENAI_API_KEY) {
    console.error('Áudio no chat indisponível: falta OPENAI_API_KEY.')
    return fail(t('audioUnavailable'), 503)
  }

  const charge = await spendCredit(
    userId,
    input.audio ? featureCredits.chatAudio : featureCredits.chat,
  )
  if (!charge) return fail(t('outOfCredits'), 402)

  let text: string | null
  if (input.audio) {
    try {
      const { language } = await getRegion()
      text = await transcribeAudio(
        {
          type: baseMediaType(input.audio.type),
          bytes: Buffer.from(await input.audio.arrayBuffer()),
        },
        userId,
        language,
        {
          feature: 'chat_audio',
          timeout: 30_000,
          maxLength: MAX_AUDIO_TEXT_LENGTH,
        },
      )
    } catch (error) {
      console.error('Falha ao transcrever um áudio do chat.', error)
      await refundCredits(charge)
      return fail(t('audioFailed'), 502)
    }
    if (!text) {
      await refundCredits(charge)
      return fail(t('audioSilent'), 422)
    }
  } else text = input.text

  const questionId = randomUUID()
  let conversation
  try {
    conversation = await openConversation(userId, input)
    if (conversation)
      await saveTurns(
        conversation.id,
        [{ id: questionId, role: 'user', content: text }],
        Boolean(input.audio),
      )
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
      send({
        type: 'start',
        conversationId,
        ...(input.audio && { heard: text }),
      })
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
            react: async (emoji) => {
              // a reação é um enfeite: se falhar, a resposta continua
              try {
                await saveReaction(questionId, emoji)
                send({ type: 'reaction', emoji })
              } catch (error) {
                console.error('Falha ao gravar a reação do Monny.', error)
              }
            },
          },
        )) {
          content += part
          send({ type: 'text', text: part })
        }
        await saveAnswer(conversationId, content, drafts, receipts, purchases)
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
