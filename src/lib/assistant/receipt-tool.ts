import 'server-only'
import type Anthropic from '@anthropic-ai/sdk'
import { z } from 'zod'
import { findReceipts, type FoundReceipt } from '@/lib/receipt-photo-store'
import { MAX_RECEIPTS } from '@/lib/receipt-photos'
import { parseDocumentDate } from '@/lib/whatsapp-assistant/document'

export const receiptTool: Anthropic.Beta.BetaTool = {
  name: 'show_receipt',
  description:
    'Mostra na conversa a foto do comprovante ou da nota fiscal anexada a um lançamento ou a um produto comprado. A nota e o recibo do mesmo produto vêm juntos. Use quando a pessoa pedir para ver, mandar ou devolver a foto, o comprovante, a nota, o cupom ou a fatura de algo já registrado.',
  input_schema: {
    type: 'object',
    properties: {
      search: {
        type: 'string',
        description:
          'Loja, pessoa ou produto, em poucas palavras. Ex.: "são luiz". Não envie se ela não disse.',
      },
      from: {
        type: 'string',
        description: 'Primeiro dia, em AAAA-MM-DD, só se ela disse quando foi.',
      },
      to: { type: 'string', description: 'Último dia, em AAAA-MM-DD.' },
      amount: {
        type: 'number',
        description: 'Valor exato do lançamento, só se ela disse.',
      },
      count: {
        type: 'integer',
        description: `Quantas fotos, de 1 a ${MAX_RECEIPTS}, das mais novas. Use 1 para "a nota" ou "a última nota".`,
      },
    },
    required: ['count'],
    additionalProperties: false,
  },
  eager_input_streaming: true,
}

const day = z.unknown().transform(parseDocumentDate)
const inputSchema = z.object({
  search: z.string().trim().max(100).nullish().catch(null),
  from: day,
  to: day,
  amount: z.number().positive().nullish().catch(null),
  count: z.number().int().min(1).max(MAX_RECEIPTS).catch(1),
})

/** Procura as fotos e guarda em `receipts` as que vão aparecer na resposta. */
export async function runReceiptTool(
  userId: string,
  call: Anthropic.Beta.BetaToolUseBlock,
  receipts: FoundReceipt[],
): Promise<Anthropic.Beta.BetaToolResultBlockParam> {
  const result = (content: string, is_error = false) => ({
    type: 'tool_result' as const,
    tool_use_id: call.id,
    content,
    is_error,
  })
  const input = inputSchema.safeParse(call.input)
  if (!input.success) return result('Pedido inválido.', true)
  const room = MAX_RECEIPTS - receipts.length
  if (room <= 0)
    return result(
      `Nada foi mostrado: são até ${MAX_RECEIPTS} fotos por resposta. Ofereça continuar na próxima.`,
      true,
    )
  const { count, ...filter } = input.data
  const found = await findReceipts(
    userId,
    filter,
    Math.min(count, room),
    room,
  )
  for (const receipt of found.receipts)
    if (!receipts.some(({ url }) => url === receipt.url)) receipts.push(receipt)
  if (!found.receipts.length)
    return result(
      found.failed
        ? 'A foto existe, mas não abriu agora. Peça para tentar de novo em alguns minutos.'
        : 'Nenhum lançamento ou produto com foto anexada combina com o pedido. Ele pode existir sem foto.',
    )
  return result(
    JSON.stringify({
      mostradas: found.receipts.map(({ kind, description, amount, date }) => ({
        tipo:
          kind === 'invoice'
            ? 'nota fiscal'
            : kind === 'receipt'
              ? 'recibo'
              : 'comprovante',
        descricao: description,
        valor: amount,
        dia: date,
      })),
      outrasQueCombinam: found.more,
      naoAbriramAgora: found.failed,
    }),
  )
}
