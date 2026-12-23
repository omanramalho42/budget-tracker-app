import { PlanAccessError, requirePlanAccess, spendCredits } from '@/lib/billing-access'
import { featureCredits } from '@/lib/plan-catalog'
import { inngest } from '@/lib/inngest/client'
import { prisma } from '@/lib/prisma'
import {
  findReceiptUserId,
  getWhatsAppConfig,
  messageSidPattern,
  sendWhatsAppMessage,
  whatsappAddress,
} from '@/lib/twilio-whatsapp'
import { answerQuestion } from '@/lib/whatsapp-assistant/answer'
import {
  createDraft,
  draftSummary,
  findPendingDraft,
  findPreviousRequest,
  saveIncompleteRequest,
} from '@/lib/whatsapp-assistant/drafts'
import {
  MAX_REQUEST_LENGTH,
  draftWaiting,
  howTo,
  stillPending,
} from '@/lib/whatsapp-assistant/messages'
import type { RequestReading } from '@/lib/whatsapp-assistant/request'
import {
  sendConfirmation,
  templateFor,
} from '@/lib/whatsapp-assistant/templates'
import {
  todayInBrazil,
  understandRequest,
} from '@/lib/whatsapp-assistant/understand'
import { NonRetriableError } from 'inngest'

const askAmount =
  'Certo! Qual foi o valor, e com o quê? Por exemplo: “25 reais no almoço”.'

const askPhoto =
  'Certo! Envie aqui a foto do comprovante, em JPG, PNG ou WEBP, que eu leio e registro.'

const oneAtATime =
  'Percebi mais de um lançamento na mensagem. Envie um de cada vez, para você confirmar cada um.'

const notBrl =
  'Pelo WhatsApp só registro valores em reais (BRL), mas a moeda da sua conta é outra. Lance pelo app.'

const processingFailed =
  'Não consegui processar seu pedido agora. Tente de novo em alguns minutos.'

const replaced = 'O lançamento anterior, ainda sem confirmação, foi descartado.'

/** Pedido em texto, digitado ou transcrito de um áudio. */
export type WhatsAppRequestEvent = {
  from: string
  userId: string
  messageSid: string
  text: string
  source: 'text' | 'audio'
}

export const registerWhatsAppRequest = inngest.createFunction(
  {
    id: 'register-whatsapp-request',
    triggers: { event: 'app/whatsapp.request.received' },
    // uma por vez por pessoa: "25 reais" depende do pedido que veio antes
    concurrency: { limit: 1, key: 'event.data.userId' },
    checkpointing: false,
    onFailure: async ({ event, step }) => {
      const { from, userId } = event.data.event.data as WhatsAppRequestEvent
      await step.run('reply-failure-on-whatsapp', async () => {
        const config = getWhatsAppConfig()
        if ((await findReceiptUserId(config, from)) !== userId) return
        await sendWhatsAppMessage(config, from, processingFailed)
      })
    },
  },
  async ({ event, step }) => {
    const { from, userId, messageSid, source } =
      event.data as WhatsAppRequestEvent
    const text = String(event.data.text ?? '')
      .trim()
      .slice(0, MAX_REQUEST_LENGTH)
    const config = getWhatsAppConfig()
    const linkedUserId = await step.run('check-sender', () =>
      findReceiptUserId(config, from),
    )
    if (
      !whatsappAddress.test(from) ||
      linkedUserId !== userId ||
      !messageSidPattern.test(messageSid) ||
      !text
    )
      throw new NonRetriableError(
        'Evento de pedido inválido ou remetente desvinculado',
      )

    const billingError = await step.run('check-plan-credits', async () => {
      try {
        if (source === 'audio') await requirePlanAccess(userId)
        else await spendCredits(userId, featureCredits.whatsappText, 'request:' + messageSid)
        return null
      } catch (error) {
        if (error instanceof PlanAccessError) return error.message
        throw error
      }
    })
    if (billingError) {
      await step.run('reply-plan-limit', () => sendWhatsAppMessage(config, from, billingError))
      return
    }

    const heard = source === 'audio' ? `🎙 “${text.slice(0, 300)}”\n\n` : ''
    const reply = (id: string, body: string) =>
      step.run(id, async () => {
        await sendWhatsAppMessage(config, from, heard + body)
      })

    const currency = await step.run('find-currency', async () => {
      const settings = await prisma.userSettings.findUnique({
        where: { userId },
        select: { currency: true },
      })
      return settings?.currency ?? 'BRL'
    })

    const previous = await step.run('find-previous', () =>
      findPreviousRequest(userId),
    )
    const reading = (await step.run('understand-request', async () => {
      const categories = await prisma.category.findMany({
        where: { userId },
        select: { name: true, type: true },
      })
      const namesOf = (type: string) =>
        categories.filter((c) => c.type === type).map((c) => c.name)
      return understandRequest(text, {
        userId,
        categories: { expanse: namesOf('expanse'), income: namesOf('income') },
        previous,
      })
    })) as RequestReading

    if (reading.action === 'question') {
      const answer = await step.run('answer-question', async () => {
        const body = await answerQuestion(userId, reading.question, {
          today: todayInBrazil(),
          currency,
        })
        // perguntar não descarta o que espera confirmação, só lembra dele
        const pending = await findPendingDraft(userId)
        return pending ? `${body}\n\n${draftWaiting}` : body
      })
      await reply('reply-question', answer)
      return { action: reading.action, question: reading.question.kind }
    }

    // consultar vale para qualquer moeda; registrar, só em reais
    if (currency !== 'BRL') {
      await reply('reply-currency', notBrl)
      return
    }

    if (
      reading.action === 'scan' ||
      reading.action === 'multiple' ||
      reading.action === 'other'
    ) {
      // nada disso descarta o que já espera confirmação, como uma foto lida
      const pending = await step.run('check-pending', async () =>
        Boolean(await findPendingDraft(userId)),
      )
      const answer = {
        scan: pending ? stillPending : askPhoto,
        multiple: oneAtATime,
        other: pending ? stillPending : howTo,
      }[reading.action]
      await reply('reply-without-draft', answer)
      return { action: reading.action }
    }

    const continues = Boolean(previous && reading.continuesPrevious)
    // guarda o pedido inteiro, para a próxima mensagem poder corrigi-lo
    const requestText = (continues ? `${previous}\n${text}` : text).slice(
      -MAX_REQUEST_LENGTH,
    )

    if (reading.action === 'missing_amount') {
      const pending = await step.run('save-incomplete', async () => {
        if (await findPendingDraft(userId)) return true
        await saveIncompleteRequest({ userId, from, messageSid, requestText })
        return false
      })
      await reply('ask-amount', pending ? stillPending : askAmount)
      return { action: reading.action }
    }

    const { analysis } = reading
    const summary = await step.run('create-draft', async () => {
      const draft = await createDraft({
        userId,
        from,
        messageSid,
        analysis,
        requestText,
      })
      return [
        ...(draft.replaced && !continues ? [replaced, ''] : []),
        draftSummary(draft.context),
      ].join('\n')
    })
    await step.run('ask-confirmation', async () => {
      await sendConfirmation(
        config,
        from,
        templateFor(analysis.kind, analysis.direction),
        heard + summary,
      )
    })
  },
)
