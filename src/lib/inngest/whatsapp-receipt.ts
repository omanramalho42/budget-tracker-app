import { MAX_UPLOAD_BYTES } from '@/lib/compress-image'
import { inngest } from '@/lib/inngest/client'
import { prisma } from '@/lib/prisma'
import {
  findReceiptUserId,
  getWhatsAppConfig,
  messageSidPattern,
  receiptImageTypes,
  sendWhatsAppMessage,
  whatsappAddress,
} from '@/lib/twilio-whatsapp'
import { analyzeFinancialDocument } from '@/lib/whatsapp-assistant/analyze'
import {
  companyContextFor,
  type CompanyContext,
} from '@/lib/whatsapp-assistant/company'
import type {
  DocumentReading,
  UnreadableReason,
} from '@/lib/whatsapp-assistant/document'
import { createDraft, draftSummary } from '@/lib/whatsapp-assistant/drafts'
import {
  sendConfirmation,
  templateFor,
} from '@/lib/whatsapp-assistant/templates'
import { NonRetriableError } from 'inngest'

async function downloadImage(
  config: ReturnType<typeof getWhatsAppConfig>,
  messageSid: string,
  mediaSid: string,
) {
  const url = `https://api.twilio.com/2010-04-01/Accounts/${config.accountSid}/Messages/${messageSid}/Media/${mediaSid}`
  const response = await fetch(url, {
    headers: {
      Authorization: `Basic ${Buffer.from(`${config.accountSid}:${config.authToken}`).toString('base64')}`,
    },
    signal: AbortSignal.timeout(15_000),
    cache: 'no-store',
  })
  if (!response.ok) throw new Error('Falha no download da mídia do Twilio')

  const contentType = response.headers.get('content-type')?.split(';')[0]
  if (!response.body || !contentType || !receiptImageTypes.has(contentType)) {
    await response.body?.cancel()
    return null
  }

  const chunks: Uint8Array[] = []
  const reader = response.body.getReader()
  let size = 0
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > MAX_UPLOAD_BYTES) {
        await reader.cancel()
        return null
      }
      chunks.push(value)
    }
  } finally {
    reader.releaseLock()
  }

  return size
    ? `data:${contentType};base64,${Buffer.concat(chunks).toString('base64')}`
    : null
}

const unreadable: Record<UnreadableReason, string> = {
  image:
    'Não consegui abrir essa imagem. Envie a foto em JPG, PNG ou WEBP, de até 10 MB.',
  document:
    'Não consegui identificar um cupom, nota fiscal, fatura de cartão ou comprovante nesta imagem. Envie uma foto mais nítida, com o documento inteiro.',
  amount:
    'Reconheci o documento, mas não consegui ler o valor total. Envie outra foto com o total visível, sem cortar as bordas.',
  date: 'Reconheci o documento, mas não consegui ler a data. Envie outra foto em que a data apareça inteira.',
}

const processingFailed =
  'Não consegui processar o documento agora. Tente enviar a foto de novo em alguns minutos.'

const savedWithoutReply =
  'Sua despesa foi registrada. Confira os dados no histórico do app.'

const notBrl =
  'A importação pelo WhatsApp só registra valores em reais (BRL), mas a moeda da sua conta é outra. Lance esta despesa pelo app.'

export const registerWhatsAppReceipt = inngest.createFunction(
  {
    id: 'register-whatsapp-receipt',
    triggers: { event: 'app/whatsapp.receipt.received' },
    concurrency: { limit: 1, key: 'event.data.messageSid' },
    // cada leitura da IA em uma requisição própria, para caber no maxDuration
    checkpointing: false,
    // falha definitiva (ex.: OpenAI fora do ar após as novas tentativas):
    // avisa o remetente, se ele ainda estiver vinculado, para não ficar sem resposta
    onFailure: async ({ event, step }) => {
      const { from, userId, messageSid } = event.data.event.data
      await step.run('reply-failure-on-whatsapp', async () => {
        const config = getWhatsAppConfig()
        if ((await findReceiptUserId(config, from)) !== userId) return
        // se a despesa já foi salva (falhou só a confirmação), não pede
        // reenvio: uma nova mensagem teria outro MessageSid e duplicaria
        const saved = await prisma.transaction.findUnique({
          where: {
            userId_fingerprint: {
              userId,
              fingerprint: `whatsapp:${messageSid}`,
            },
          },
          select: { id: true },
        })
        await sendWhatsAppMessage(
          config,
          from,
          saved ? savedWithoutReply : processingFailed,
        )
      })
    },
  },
  async ({ event, step }) => {
    const { from, userId, messageSid, mediaSid, mediaType } = event.data
    const config = getWhatsAppConfig()
    const linkedUserId = await step.run('check-sender', () =>
      findReceiptUserId(config, from),
    )
    if (
      !whatsappAddress.test(from) ||
      linkedUserId !== userId ||
      !messageSidPattern.test(messageSid) ||
      !/^ME[a-fA-F0-9]{32}$/.test(mediaSid) ||
      !receiptImageTypes.has(mediaType)
    )
      throw new NonRetriableError(
        'Evento de recibo inválido ou remetente desvinculado',
      )

    const fingerprint = `whatsapp:${messageSid}`
    const registered = await step.run('find-expense', () =>
      prisma.transaction.findUnique({
        where: { userId_fingerprint: { userId, fingerprint } },
        select: { id: true },
      }),
    )
    if (registered) return

    // o extrator lê cupons em reais: não grava valores em BRL numa conta em outra moeda
    const currency = await step.run('find-currency', async () => {
      const settings = await prisma.userSettings.findUnique({
        where: { userId },
        select: { currency: true },
      })
      return settings?.currency ?? 'BRL'
    })
    if (currency !== 'BRL') {
      await step.run('reply-currency-on-whatsapp', async () => {
        await sendWhatsAppMessage(config, from, notBrl)
      })
      return
    }

    // lê a imagem e entende o tipo (cupom, nota, fatura, Pix) e a direção
    const readDocument = async (
      effort: 'low' | 'medium',
    ): Promise<DocumentReading> => {
      const image = await downloadImage(config, messageSid, mediaSid)
      if (!image) return { ok: false, reason: 'image' }
      const [user, categories] = await Promise.all([
        prisma.user.findUnique({
          where: { id: userId },
          select: { firstName: true, lastName: true },
        }),
        prisma.category.findMany({
          where: { userId },
          select: { name: true, type: true },
        }),
      ])
      return analyzeFinancialDocument(
        image,
        {
          userId,
          holder: [user?.firstName, user?.lastName].filter(Boolean).join(' '),
          categories: {
            expanse: categories
              .filter((c) => c.type === 'expanse')
              .map((c) => c.name),
            income: categories
              .filter((c) => c.type === 'income')
              .map((c) => c.name),
          },
        },
        effort,
      )
    }

    const first = (await step.run('read-document', () =>
      readDocument('low'),
    )) as DocumentReading
    let reading = first
    // não leu, ou a data parece errada: tenta de novo com mais atenção antes
    // de pedir outra foto
    if (first.ok ? first.analysis.unusualDate : first.reason !== 'image') {
      try {
        reading = (await step.run('reread-document', () =>
          readDocument('medium'),
        )) as DocumentReading
      } catch (error) {
        if (!first.ok) throw error
      }
      if (!reading.ok && first.ok) reading = first
    }

    if (!reading.ok) {
      const { reason } = reading
      await step.run('reply-unreadable', async () => {
        await sendWhatsAppMessage(config, from, unreadable[reason])
      })
      // aparece na execução do Inngest, para investigar recusas
      return { unreadable: reason }
    }
    const { analysis } = reading

    // empresa e ramo pelo CNPJ. Só enriquece: se falhar, segue sem a sugestão
    const company = (await step.run('identify-company', async () => {
      try {
        return await companyContextFor(userId, analysis)
      } catch {
        console.error('Falha ao identificar a empresa do comprovante')
        return {}
      }
    })) as CompanyContext

    // guarda a leitura e pergunta pelos botões antes de gravar
    const summary = await step.run('create-draft', async () => {
      const { context } = await createDraft({
        userId,
        from,
        messageSid,
        analysis,
        company,
      })
      return draftSummary(context)
    })

    await step.run('ask-confirmation', async () => {
      await sendConfirmation(
        config,
        from,
        templateFor(analysis.kind, analysis.direction),
        summary,
      )
    })
  },
)
