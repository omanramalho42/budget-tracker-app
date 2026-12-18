import { scanReceiptImage } from '@/lib/scan-receipt-image'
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
import { uncategorized } from '@/lib/uncategorized'
import { updateTransactionHistory } from '@/lib/update-transaction-history'
import { CreateTransactionSchema } from '@/schema/transaction'
import { NonRetriableError } from 'inngest'

async function downloadImage(
  config: ReturnType<typeof getWhatsAppConfig>,
  messageSid: string,
  mediaSid: string,
  mediaType: string,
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
  if (!response.body || contentType !== mediaType) {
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
    ? `data:${mediaType};base64,${Buffer.concat(chunks).toString('base64')}`
    : null
}

const unreadable =
  'Não consegui ler a data e o valor total do documento. Envie uma foto mais nítida, em JPG, PNG ou WEBP, de até 10 MB.'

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

    const receipt = await step.run('read-receipt', async () => {
      const image = await downloadImage(config, messageSid, mediaSid, mediaType)
      if (!image) return null
      return scanReceiptImage(image, () => {}, { requireExplicitTotal: true })
    })

    const date = new Date(`${receipt?.date}T00:00:00Z`)
    const parsed =
      receipt &&
      CreateTransactionSchema.safeParse({
        ...receipt,
        date,
        type: 'expanse',
      })

    let reply = unreadable
    if (
      receipt &&
      parsed &&
      parsed.success &&
      /^\d{4}-\d{2}-\d{2}$/.test(receipt.date) &&
      date.toISOString().slice(0, 10) === receipt.date
    ) {
      const { amount, description, merchant, cnpj, items } = parsed.data
      await step.run('save-expense', async () => {
        const category = await uncategorized(userId, 'expanse')
        await prisma.$transaction(async (tx) => {
          if (
            await tx.transaction.findUnique({
              where: { userId_fingerprint: { userId, fingerprint } },
              select: { id: true },
            })
          )
            return

          const expense = await tx.transaction.create({
            data: {
              userId,
              fingerprint,
              amount,
              date,
              description: description || merchant || 'Cupom fiscal',
              type: 'expanse',
              categoryId: category.id,
              categoryIcon: category.icon,
              sourceApp: 'receipt',
              sourceRefId: cnpj || null,
              sourceRefLabel: merchant || null,
              items: { create: items ?? [] },
            },
          })
          await updateTransactionHistory(tx, userId, [expense], 1)
        })
      })

      const amountLabel = new Intl.NumberFormat('pt-BR', {
        style: 'currency',
        currency: 'BRL',
      }).format(amount)
      const dateLabel = receipt.date.split('-').reverse().join('/')
      reply = `Despesa registrada: ${amountLabel} em ${dateLabel}. Confira os dados no histórico do app.`
    }

    await step.run('reply-on-whatsapp', async () => {
      await sendWhatsAppMessage(config, from, reply)
    })
  },
)
