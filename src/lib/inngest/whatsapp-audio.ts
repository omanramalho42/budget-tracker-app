import { PlanAccessError, spendCredits } from '@/lib/billing-access'
import { featureCredits } from '@/lib/plan-catalog'
import { inngest } from '@/lib/inngest/client'
import {
  findReceiptUserId,
  getWhatsAppConfig,
  mediaSidPattern,
  messageSidPattern,
  sendWhatsAppMessage,
  whatsappAddress,
} from '@/lib/twilio-whatsapp'
import { audioTypes, MAX_AUDIO_BYTES } from '@/lib/whatsapp-assistant/audio'
import { userChatLanguage, userTexts } from '@/lib/whatsapp-assistant/contact'
import { planLimitReply } from '@/lib/whatsapp-assistant/plan-limit'
import { downloadMedia } from '@/lib/whatsapp-assistant/media'
import { transcribeAudio } from '@/lib/whatsapp-assistant/transcribe'
import { NonRetriableError } from 'inngest'

type Heard = { text: string } | { problem: 'audio' | 'silence' }

/** Transcreve a mensagem de voz e a entrega como um pedido em texto. */
export const transcribeWhatsAppAudio = inngest.createFunction(
  {
    id: 'transcribe-whatsapp-audio',
    triggers: { event: 'app/whatsapp.audio.received' },
    concurrency: { limit: 1, key: 'event.data.messageSid' },
    // a transcrição em uma requisição própria, para caber no maxDuration
    checkpointing: false,
    onFailure: async ({ event, step }) => {
      const { from, userId } = event.data.event.data
      await step.run('reply-failure-on-whatsapp', async () => {
        const config = getWhatsAppConfig()
        if ((await findReceiptUserId(config, from)) !== userId) return
        await sendWhatsAppMessage(
          config,
          from,
          (await userTexts(userId)).audioFailed,
        )
      })
    },
  },
  async ({ event, step }) => {
    const { from, userId, messageSid, mediaSid } = event.data
    const config = getWhatsAppConfig()
    const linkedUserId = await step.run('check-sender', () =>
      findReceiptUserId(config, from),
    )
    if (
      !whatsappAddress.test(from) ||
      linkedUserId !== userId ||
      !messageSidPattern.test(messageSid) ||
      !mediaSidPattern.test(mediaSid)
    )
      throw new NonRetriableError(
        'Evento de áudio inválido ou remetente desvinculado',
      )

    const billingError = await step.run('check-plan-credits', async () => {
      try {
        await spendCredits(userId, featureCredits.whatsappAudio, 'audio:' + messageSid)
        return null
      } catch (error) {
        if (error instanceof PlanAccessError)
          return planLimitReply(await userTexts(userId), error.reason, config)
        throw error
      }
    })
    if (billingError) {
      await step.run('reply-plan-limit', () => sendWhatsAppMessage(config, from, billingError))
      return
    }

    const heard = (await step.run('transcribe', async (): Promise<Heard> => {
      const audio = await downloadMedia(config, messageSid, mediaSid, {
        types: audioTypes,
        maxBytes: MAX_AUDIO_BYTES,
      })
      if (!audio) return { problem: 'audio' }
      const text = await transcribeAudio(
        audio,
        userId,
        await userChatLanguage(userId),
      )
      return text ? { text } : { problem: 'silence' }
    })) as Heard

    if ('problem' in heard) {
      await step.run('reply-not-heard', async () => {
        const t = await userTexts(userId)
        await sendWhatsAppMessage(
          config,
          from,
          heard.problem === 'audio' ? t.audioUnreadable : t.audioSilent,
        )
      })
      // aparece na execução do Inngest, para investigar recusas
      return { problem: heard.problem }
    }

    await step.sendEvent('request-transaction', {
      id: `twilio-request-${messageSid}`,
      name: 'app/whatsapp.request.received',
      data: { from, userId, messageSid, text: heard.text, source: 'audio' },
    })
  },
)
