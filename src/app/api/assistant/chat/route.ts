import { randomUUID } from 'node:crypto'
import { getTranslations } from 'next-intl/server'
import { answer } from '@/lib/assistant/answer'
import {
  chatAudioInput,
  chatInput,
  chatPhotoInput,
  type ChatEvent,
} from '@/lib/assistant/api'
import {
  chatPhotoTypes,
  readChatPhoto,
  readsDocuments,
  storeChatPhoto,
  type DocumentDraftInput,
} from '@/lib/assistant/chat-photo'
import { documentNote } from '@/lib/assistant/document-view'
import {
  openConversation,
  saveAnswer,
  saveReaction,
  saveTurns,
} from '@/lib/assistant/conversations'
import { MAX_AUDIO_TEXT_LENGTH } from '@/lib/assistant/config'
import { spendCredit } from '@/lib/assistant/credits'
import { refundCredits } from '@/lib/billing-access'
import { MAX_UPLOAD_BYTES } from '@/lib/compress-image'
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
import { formatDate, formatMoney } from '@/lib/whatsapp-assistant/format'
import { TEXTS } from '@/lib/whatsapp-assistant/texts'
import { transcribeAudio } from '@/lib/whatsapp-assistant/transcribe'
import { getRegion } from '@/i18n/region'

export const dynamic = 'force-dynamic'
// a transcrição de um áudio vem antes da resposta, e a leitura de uma foto pode
// levar até 80 s, com a segunda tentativa
export const maxDuration = 180

/** A mensagem escrita (JSON), gravada ou com foto (formulário). Null se for inválida. */
async function readMessage(request: Request) {
  if (!request.headers.get('content-type')?.startsWith('multipart/form-data')) {
    const { data } = chatInput.safeParse(await request.json().catch(() => null))
    return data && { ...data, audio: null, photo: null }
  }
  const form = await request.formData().catch(() => null)
  if (!form) return null
  const target = {
    conversationId: form.get('conversationId') ?? undefined,
    assistantId: form.get('assistantId') ?? undefined,
  }
  const photo = form.get('photo')
  if (photo instanceof File) {
    if (
      !photo.size ||
      photo.size > MAX_UPLOAD_BYTES ||
      !chatPhotoTypes.has(photo.type)
    )
      return null
    const { data } = chatPhotoInput.safeParse({
      ...target,
      text: form.get('text') ?? undefined,
    })
    return data && { ...data, audio: null, photo }
  }
  const audio = form.get('audio')
  if (!(audio instanceof File)) return null
  if (
    !audio.size ||
    audio.size > MAX_AUDIO_BYTES ||
    !audioTypes.has(baseMediaType(audio.type))
  )
    return null
  const { data } = chatAudioInput.safeParse(target)
  return data && { ...data, audio, photo: null }
}

/** Lê a foto e diz o que achou, ou por que não deu para ler. */
async function photoReply(userId: string, photoUrl: string) {
  const t = await getTranslations('Monny')
  const { language } = await getRegion()
  const texts = TEXTS[language]
  let read
  try {
    read = await readChatPhoto(userId, photoUrl)
  } catch (error) {
    console.error('Falha ao ler a foto enviada no chat.', error)
    return { text: `${texts.documentFailed} ${t('photoRefunded')}` }
  }
  if (!read.ok)
    return { text: `${texts.unreadable[read.reason]} ${t('photoRefunded')}` }
  const { analysis, draft } = read
  const amount = formatMoney(texts, analysis.amount)
  return {
    draft,
    note: documentNote(analysis),
    text:
      analysis.kind === 'card_statement'
        ? t('statementRead', {
            name: analysis.issuer || texts.card,
            count: analysis.entries.length,
            amount,
          })
        : t('documentRead', {
            name:
              analysis.counterparty ||
              analysis.description ||
              t(`document_${analysis.kind}`),
            amount,
            date: formatDate(texts, analysis.date),
          }),
  }
}

export async function POST(request: Request) {
  const t = await getTranslations('AssistantErrors')
  const fail = (error: string, status: number) =>
    Response.json({ error }, { status })

  const userId = await sessionUserId()
  if (!userId) return fail(t('userNotFound'), 401)
  const input = await readMessage(request)
  if (!input) return fail(t('invalidMessage'), 400)
  // sem legenda, a foto é lida sem passar pelo Monny
  const caption = input.photo ? input.text : ''
  if (!process.env.ANTHROPIC_API_KEY && (!input.photo || caption)) {
    console.error('Chat indisponível: falta ANTHROPIC_API_KEY no servidor.')
    return fail(t('aiChatIsUnavailableYouCan'), 503)
  }

  if (input.audio && !process.env.OPENAI_API_KEY) {
    console.error('Áudio no chat indisponível: falta OPENAI_API_KEY.')
    return fail(t('audioUnavailable'), 503)
  }

  if (input.photo) {
    if (!process.env.OPENAI_API_KEY) {
      console.error('Foto no chat indisponível: falta OPENAI_API_KEY.')
      return fail(t('photoUnavailable'), 503)
    }
    if (!(await readsDocuments(userId))) return fail(t('photoOnlyBrl'), 422)
  }

  const charge = await spendCredit(
    userId,
    input.photo
      ? featureCredits.scan + (caption ? featureCredits.chat : 0)
      : input.audio
        ? featureCredits.chatAudio
        : featureCredits.chat,
  )
  if (!charge) return fail(t('outOfCredits'), 402)

  let text: string | null
  let photoUrl: string | undefined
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
  } else if (input.photo) {
    try {
      photoUrl = await storeChatPhoto(input.photo)
    } catch (error) {
      console.error('Falha ao guardar a foto enviada no chat.', error)
      await refundCredits(charge)
      return fail(t('photoFailed'), 502)
    }
    text = caption || (await getTranslations('Monny'))('photoSent')
  } else text = input.text

  const questionId = randomUUID()
  let conversation
  try {
    conversation = await openConversation(userId, input)
    if (conversation)
      await saveTurns(
        conversation.id,
        [{ id: questionId, role: 'user', content: text, photoUrl }],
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
      const documents: DocumentDraftInput[] = []
      let note: string | undefined
      // o texto pronto da leitura, para a foto sem legenda ou se o Monny falhar
      let reply = ''
      let refunded = false
      const save = async () => {
        await saveAnswer(
          conversationId,
          content,
          drafts,
          receipts,
          purchases,
          documents,
        )
        send({ type: 'done' })
      }
      const say = (part: string) => {
        content += part
        send({ type: 'text', text: part })
      }
      try {
        if (photoUrl) {
          const read = await photoReply(userId, photoUrl)
          reply = read.text
          if (read.draft) {
            documents.push(read.draft)
            note = read.note
          } else {
            await refundCredits(charge)
            refunded = true
          }
        }
        if (photoUrl && (!note || !caption)) say(reply)
        else
          for await (const part of answer(
            userId,
            { id: conversationId, assistantId },
            {
              voice: false,
              drafts,
              receipts,
              purchases,
              // o documento da foto só é lançado pelo cartão
              transactionRequestId: photoUrl ? undefined : randomUUID(),
              note,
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
            say(part)
          }
        await save()
      } catch (error) {
        console.error('Falha ao responder no chat do assistente.', error)
        // a leitura já está pronta: o cartão não se perde com a resposta
        const kept =
          documents.length > 0 &&
          (await Promise.resolve()
            .then(() => {
              if (!content) say(reply)
              return save()
            })
            .then(
              () => true,
              () => false,
            ))
        if (!kept) {
          if (!refunded) await refundCredits(charge)
          send({ type: 'error', error: t('couldntReachTheAssistantRightNow') })
        }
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
