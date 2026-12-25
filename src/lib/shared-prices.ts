import 'server-only'
import { isValidCnpj } from '@/lib/cnpj'
import { inngest } from '@/lib/inngest/client'
import { itemKindSchema, withoutPlates } from '@/lib/item-kinds'
import { measuredName } from '@/lib/item-measures'
import { prisma } from '@/lib/prisma'
import {
  getPriceConsent,
  locateStores,
  replaceSharedPrices,
} from '@/services/microservice/prices'
import { microserviceEnabled } from '@/services/microservice/request'

const MAX_ITEMS = 5000
const MONTHS = 24

/**
 * Envia os preços dos cupons de quem autorizou. Sem autorização, nada sai do
 * Budget. Só vão loja, produto e seu tipo, preço e data da compra.
 * Em serviços, também o detalhe, sem placa de carro.
 */
export async function syncSharedPrices(userId: string) {
  const { enabled } = await getPriceConsent(userId)
  if (!enabled) return false
  const since = new Date()
  since.setMonth(since.getMonth() - MONTHS)
  const items = await prisma.transactionItem.findMany({
    where: {
      unitPrice: { gt: 0 },
      transaction: {
        userId,
        type: 'expanse',
        isActive: true,
        sourceApp: { in: ['receipt', 'whatsapp'] },
        sourceRefId: { not: null },
        date: { gte: since, lte: new Date() },
      },
    },
    select: {
      id: true,
      name: true,
      quantity: true,
      unitPrice: true,
      unit: true,
      size: true,
      kind: true,
      detail: true,
      transaction: {
        select: { date: true, sourceRefId: true, sourceRefLabel: true },
      },
    },
    orderBy: { transaction: { date: 'desc' } },
    take: MAX_ITEMS,
  })
  await replaceSharedPrices(
    userId,
    items.flatMap((item) => {
      const { id, name, unitPrice, detail, transaction } = item
      const cnpj = transaction.sourceRefId!
      const kind = itemKindSchema.parse(item.kind)
      const service = kind === 'service'
      const product = (
        service ? withoutPlates(name) : measuredName(item)
      ).slice(0, 250)
      const priceCents = Math.round(unitPrice * 100)
      if (!isValidCnpj(cnpj) || !product || priceCents < 1) return []
      return [
        {
          id,
          cnpj,
          store: transaction.sourceRefLabel?.trim().slice(0, 250) || cnpj,
          product,
          priceCents,
          date: transaction.date.toISOString().slice(0, 10),
          kind,
          detail: (service && detail && withoutPlates(detail)) || null,
        },
      ]
    }),
  )
  return true
}

/** Agenda o envio depois de uma mudança nos gastos. Nunca lança erro. */
export async function requestPriceSync(userId: string) {
  if (!microserviceEnabled()) return
  if (!process.env.INNGEST_EVENT_KEY && !process.env.INNGEST_DEV) return
  try {
    await inngest.send({ name: 'app/shared-prices.sync', data: { userId } })
  } catch {
    console.error('Não foi possível agendar o envio de preços compartilhados')
  }
}

export { locateStores }
