import 'server-only'
import { createHash } from 'node:crypto'
import type Anthropic from '@anthropic-ai/sdk'
import { z } from 'zod'
import { notifyBudgetAfterExpense } from '@/lib/budget-after-write'
import { prisma } from '@/lib/prisma'
import { formatDay, parseDay } from '@/lib/reminders'
import { uncategorized } from '@/lib/uncategorized'
import { updateTransactionHistory } from '@/lib/update-transaction-history'

const MAX_ENTRIES = 10
const entry = z.object({
  type: z.enum(['income', 'expanse']),
  amount: z.number().finite().positive(),
  description: z.string().trim().min(1).max(200),
  date: z.string().date(),
  category: z.string().trim().min(1).max(100).optional(),
})
const input = z.object({ entries: z.array(entry).min(1).max(MAX_ENTRIES) })

export const transactionTool: Anthropic.Beta.BetaTool = {
  name: 'create_transactions',
  description:
    'Registra no app os gastos e entradas que a pessoa pediu para lançar.',
  input_schema: {
    type: 'object',
    properties: {
      entries: {
        type: 'array',
        minItems: 1,
        maxItems: MAX_ENTRIES,
        items: {
          type: 'object',
          properties: {
            type: { type: 'string', enum: ['income', 'expanse'] },
            amount: {
              type: 'number',
              description: 'Valor positivo na moeda da pessoa.',
            },
            description: { type: 'string', maxLength: 200 },
            date: { type: 'string', description: 'Data em AAAA-MM-DD.' },
            category: {
              type: 'string',
              description: 'Nome de uma categoria existente, se conhecida.',
            },
          },
          required: ['type', 'amount', 'description', 'date'],
          additionalProperties: false,
        },
      },
    },
    required: ['entries'],
    additionalProperties: false,
  },
}

export async function runTransactionTool(
  userId: string,
  requestId: string,
  call: Anthropic.Beta.BetaToolUseBlock,
): Promise<Anthropic.Beta.BetaToolResultBlockParam> {
  const result = (content: string, isError = false) => ({
    type: 'tool_result' as const,
    tool_use_id: call.id,
    content,
    is_error: isError,
  })
  const parsed = input.safeParse(call.input)
  if (!parsed.success)
    return result(
      'Confira o valor, o tipo, a descrição e a data dos lançamentos.',
      true,
    )

  const key = createHash('sha256').update(requestId).digest('hex')
  const prefix = `monny-chat:${key}:`
  try {
    const { rows, spent } = await prisma.$transaction(async (tx) => {
      const data = []
      for (const [index, item] of parsed.data.entries.entries()) {
        const { type, amount, description, date, category: name } = item
        const match = name
          ? await tx.category.findFirst({
              where: {
                userId,
                type,
                name: { equals: name, mode: 'insensitive' },
              },
            })
          : null
        const category = match ?? (await uncategorized(userId, type, tx))
        data.push({
          userId,
          type,
          amount,
          description,
          date: parseDay(date),
          categoryId: category.id,
          categoryIcon: category.icon,
          sourceApp: 'monny-chat',
          fingerprint: prefix + index,
        })
      }
      // O primeiro lançamento reserva o pedido. Repetições devolvem o lote salvo.
      const [first, ...rest] = data
      const { count } = await tx.transaction.createMany({
        data: first,
        skipDuplicates: true,
      })
      if (count && rest.length) await tx.transaction.createMany({ data: rest })
      const rows = await tx.transaction.findMany({
        where: { userId, fingerprint: { startsWith: prefix } },
        include: { category: { select: { name: true } } },
        orderBy: { fingerprint: 'asc' },
      })
      if (count) await updateTransactionHistory(tx, userId, rows, 1)
      return {
        rows,
        spent: Boolean(count) && rows.some(({ type }) => type === 'expanse'),
      }
    })
    if (spent) await notifyBudgetAfterExpense(userId, { enqueueOnly: true })
    return result(
      JSON.stringify(
        rows.map(({ type, amount, description, date, category }) => ({
          type,
          amount,
          description,
          date: formatDay(date),
          category: category.name,
        })),
      ),
    )
  } catch (error) {
    console.error('Falha ao registrar lançamentos do Monny.', error)
    return result('Não foi possível salvar os lançamentos deste pedido.', true)
  }
}
