import 'server-only'
import type { Prisma } from '@prisma/client'

import { isValidCnpj } from '@/lib/cnpj'
import { parseDay } from '@/lib/reminders'
import type { TransactionItemSchemaType } from '@/schema/transaction'

type Tx = Prisma.TransactionClient
type Item = TransactionItemSchemaType

const DAY = 86_400_000

export const itemRows = (items: Item[]) =>
  items
    .filter(({ name }) => name.trim())
    .map((item) => ({
      name: item.name.trim(),
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      totalPrice: item.totalPrice,
      kind: item.kind,
      detail: item.kind === 'service' ? item.detail : null,
      unit: item.unit,
      size: item.size,
    }))

/**
 * O gasto que a pessoa já tinha lançado. Só vale se for um só: na dúvida, o
 * produto fica sem ligação, em vez de ligado ao gasto errado.
 */
export async function findExpense(
  tx: Tx,
  userId: string,
  amount: number,
  day: string,
) {
  const date = parseDay(day).getTime()
  const found = await tx.transaction.findMany({
    where: {
      userId,
      type: 'expanse',
      isActive: true,
      wish: null,
      amount: { gt: amount - 0.005, lt: amount + 0.005 },
      date: {
        gte: new Date(date - 3 * DAY),
        lt: new Date(date + 4 * DAY),
      },
    },
    select: { id: true },
    take: 2,
  })
  return found.length === 1 ? found[0].id : null
}

/**
 * Diz de qual loja foi o gasto e quais produtos tinha. É assim que o preço entra
 * na cotação da empresa e, com autorização, na comparação entre pessoas.
 */
export async function linkStore(
  tx: Tx,
  userId: string,
  transactionId: string,
  store: { cnpj: string; merchant: string; items: Item[] },
) {
  const transaction = await tx.transaction.findFirst({
    where: { id: transactionId, userId, type: 'expanse', isActive: true },
    select: {
      sourceApp: true,
      sourceRefId: true,
      _count: { select: { items: true } },
    },
  })
  // outras origens guardam ali o próprio código (lembrete, hábito, compra)
  if (
    !transaction ||
    (transaction.sourceRefId && !isValidCnpj(transaction.sourceRefId))
  )
    return false
  await tx.transaction.update({
    where: { id: transactionId },
    data: {
      sourceRefId: store.cnpj || null,
      ...(store.merchant && { sourceRefLabel: store.merchant }),
      ...(store.cnpj && {
        sourceApp:
          transaction.sourceApp === 'whatsapp' ? 'whatsapp' : 'receipt',
        // itens que já vieram de uma nota continuam valendo
        ...(!transaction._count.items && {
          items: { create: itemRows(store.items) },
        }),
      }),
    },
  })
  return Boolean(store.cnpj)
}
