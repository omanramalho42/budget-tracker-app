import 'server-only'
import type Anthropic from '@anthropic-ai/sdk'
import type OpenAI from 'openai'
import { estimateAudioCostUsd, estimateCostUsd } from '@/lib/ai-pricing'
import { prisma } from '@/lib/prisma'

export const aiFeatures = {
  receipt: 'receiptReading' as const,
  invoice: 'statementReading' as const,
  whatsapp: 'whatsappDocument' as const,
  whatsapp_audio: 'whatsappAudio' as const,
  whatsapp_request: 'whatsappRequest' as const,
  chat_audio: 'chatAudio' as const,
  assistant: 'savingsAssistant' as const,
  call_entries: 'callEntries' as const,
  assistant_voice: 'liveVoice' as const,
  prices: 'priceComparison' as const,
  goal_plan: 'goalPlan' as const,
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
  await saveUsage({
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
  })
}

/** Registra uma transcrição, cobrada pela duração do áudio e não por tokens. */
export async function recordTranscriptionUsage(
  userId: string,
  feature: keyof typeof aiFeatures,
  model: string,
  usage: OpenAI.Audio.Transcription['usage'],
) {
  await saveUsage({
    userId,
    feature,
    model,
    inputTokens: usage?.type === 'tokens' ? usage.input_tokens : 0,
    outputTokens: usage?.type === 'tokens' ? usage.output_tokens : 0,
    costUsd:
      usage?.type === 'duration'
        ? estimateAudioCostUsd(model, usage.seconds)
        : null,
  })
}

/** Registra uma resposta do Claude. */
export async function recordClaudeUsage(
  userId: string,
  feature: keyof typeof aiFeatures,
  model: string,
  usage: Anthropic.Beta.BetaUsage,
) {
  const cached = usage.cache_read_input_tokens ?? 0
  const cacheWrite = usage.cache_creation_input_tokens ?? 0
  const input = usage.input_tokens + cached + cacheWrite
  await saveUsage({
    userId,
    feature,
    model,
    inputTokens: input,
    outputTokens: usage.output_tokens,
    costUsd: estimateCostUsd(model, {
      input,
      cached,
      cacheWrite,
      output: usage.output_tokens,
    }),
  })
}

/** Registra uma chamada de voz, cobrada pela duração. */
export async function recordVoiceUsage(
  userId: string,
  model: string,
  seconds: number,
) {
  await saveUsage({
    userId,
    feature: 'assistant_voice',
    model,
    inputTokens: 0,
    outputTokens: 0,
    costUsd: estimateAudioCostUsd(model, seconds),
  })
}

async function saveUsage(data: {
  userId: string
  feature: keyof typeof aiFeatures
  model: string
  inputTokens: number
  outputTokens: number
  costUsd: number | null
}) {
  try {
    await prisma.aiUsage.create({ data })
  } catch {
    console.error('Falha ao registrar o consumo de IA', {
      feature: data.feature,
    })
  }
}
