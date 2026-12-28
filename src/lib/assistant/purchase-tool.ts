import 'server-only'
import type Anthropic from '@anthropic-ai/sdk'

import {
  preparePurchase,
  type PurchaseDraft,
} from '@/lib/services/purchase-agent'
import {
  MAX_WISHES,
  PreparePurchaseSchema,
  PURCHASE_PAYMENTS,
} from '@/schema/purchase'

/** Cartões de compra em uma mesma resposta. */
const MAX_PURCHASES = 2

export const purchaseTool: Anthropic.Beta.BetaTool = {
  name: 'prepare_purchase',
  description:
    'Prepara uma compra, um pagamento, uma reserva ou um pacote de itens para a pessoa aprovar. Calcula quanto dá para gastar com segurança e mostra um cartão; nada é comprado, pago ou lançado antes do toque dela.',
  input_schema: {
    type: 'object',
    properties: {
      title: {
        type: 'string',
        description: 'Nome curto da compra. Ex.: "Presentes de Natal".',
      },
      category: {
        type: 'string',
        description:
          'Nome de uma categoria de gasto que já existe no resumo, se alguma servir.',
      },
      budget: {
        type: 'number',
        description: 'Teto total, só se a pessoa disse um.',
      },
      deliveryDeadline: {
        type: 'string',
        description:
          'Último dia aceito para a entrega, em AAAA-MM-DD, só se ela disse.',
      },
      buyAt: {
        type: 'string',
        description:
          'Quando a pessoa pretende comprar, em AAAA-MM-DD, só se ela disse. É diferente do prazo de entrega.',
      },
      items: {
        type: 'array',
        minItems: 1,
        maxItems: MAX_WISHES,
        description:
          'Um para cada coisa a comprar. Em presentes, um por pessoa.',
        items: {
          type: 'object',
          properties: {
            title: {
              type: 'string',
              description:
                'O produto ou serviço, específico o bastante para uma busca em loja.',
            },
            recipient: {
              type: 'string',
              description: 'Para quem é, se for presente.',
            },
            price: {
              type: 'number',
              description:
                'Preço sem frete, só se a pessoa informou. Sem ele, o app procura ofertas.',
            },
            shippingCost: {
              type: 'number',
              description: 'Frete, só se informado. 0 se for grátis.',
            },
            merchant: { type: 'string', description: 'Loja, se informada.' },
            productUrl: {
              type: 'string',
              description: 'Link do produto, se informado.',
            },
            estimatedDeliveryAt: {
              type: 'string',
              description: 'Previsão de entrega em AAAA-MM-DD, se informada.',
            },
            paymentMethod: { type: 'string', enum: [...PURCHASE_PAYMENTS] },
            paymentPayload: {
              type: 'string',
              description:
                'O Pix copia e cola ou o link de pagamento que ela mandou, sem mudar nada.',
            },
          },
          required: ['title'],
          additionalProperties: false,
        },
      },
    },
    required: ['title', 'items'],
    additionalProperties: false,
  },
  eager_input_streaming: true,
}

/** Confere o pedido, calcula o teto e guarda o pacote em `purchases`. */
export async function runPurchaseTool(
  userId: string,
  call: Anthropic.Beta.BetaToolUseBlock,
  purchases: PurchaseDraft[],
): Promise<Anthropic.Beta.BetaToolResultBlockParam> {
  const result = (content: string, isError = false) => ({
    type: 'tool_result' as const,
    tool_use_id: call.id,
    content,
    is_error: isError,
  })
  const input = PreparePurchaseSchema.safeParse(call.input)
  if (!input.success)
    return result(
      'Nada foi preparado: confira os nomes, os valores, os links e as datas em AAAA-MM-DD.',
      true,
    )
  if (purchases.length >= MAX_PURCHASES)
    return result(
      `Nada foi preparado: são até ${MAX_PURCHASES} compras por resposta.`,
      true,
    )
  try {
    const {
      draft,
      category,
      inputs,
      spend,
      totals,
      missing,
      canSearch,
      currency,
    } = await preparePurchase(userId, input.data)
    purchases.push(draft)
    return result(
      JSON.stringify({
        moeda: currency,
        categoria: category?.name ?? null,
        // null: a pessoa não cadastrou, então não há como saber
        saldoEmConta: inputs.cash,
        proximaFatura: inputs.invoice,
        contasDoMes: inputs.bills,
        reservadoNoCofrinho: inputs.reserved,
        restaDoLimiteDaCategoria: inputs.categoryLeft,
        tetoDito: inputs.budget,
        tetoSeguro: spend.limit,
        totalJaEscolhido: totals.total,
        sobraDepois: totals.left,
        passaDoTeto: totals.over,
        itensSemPreco: missing,
        cartao: !missing
          ? 'Aparece abaixo da resposta, com os botões para aprovar ou cancelar. Nada foi lançado.'
          : canSearch
            ? 'Aparece abaixo da resposta e vai procurar ofertas dos itens sem preço. Você ainda não viu nenhuma oferta.'
            : 'Aparece abaixo da resposta. A busca de ofertas ainda não está ligada: a pessoa inclui o preço e o link de cada item no próprio cartão.',
      }),
    )
  } catch (error) {
    console.error('Falha ao preparar uma compra.', error)
    return result('Não foi possível preparar a compra agora.', true)
  }
}
