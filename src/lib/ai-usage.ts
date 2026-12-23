import 'server-only'
import type OpenAI from 'openai'
import { estimateCostUsd } from '@/lib/ai-pricing'
import { prisma } from '@/lib/prisma'

export const aiFeatures = {
  receipt: 'Leitura de recibo',
  invoice: 'Leitura de fatura',
  whatsapp: 'Documento do WhatsApp',
  whatsapp_request: 'Pedido pelo WhatsApp',
  assistant: 'Assistente de economia',
  prices: 'Comparação de preços',
} as const

/** Registra o consumo. Nunca falha: o usuário não perde o resultado por isso. */
export async function recordAiUsage(
  userId: string,
  feature: keyof typeof aiFeatures,
  model: string,
  usage: OpenAI.CompletionUsage | undefined,
) {
  const inputTokens = usage?.prompt_tokens ?? 0
  const outputTokens = usage?.completion_tokens ?? 0
  try {
    await prisma.aiUsage.create({
      data: {
        userId,
        feature,
        model,
        inputTokens,
        outputTokens,
        // interrompida antes de a OpenAI informar os tokens: custo desconhecido
        costUsd: usage
          ? estimateCostUsd(model, {
              input: inputTokens,
              cached: usage.prompt_tokens_details?.cached_tokens ?? 0,
              output: outputTokens,
            })
          : null,
      },
    })
  } catch {
    console.error('Falha ao registrar o consumo de IA', { feature })
  }
}
