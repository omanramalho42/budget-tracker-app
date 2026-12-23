// Preço em dólares por milhão de tokens, conferido em 23/12/2026:
// https://developers.openai.com/api/docs/pricing
const pricing: Record<
  string,
  { input: number; cached: number; cacheWrite?: number; output: number }
> = {
  'gpt-4o-mini': { input: 0.15, cached: 0.075, output: 0.6 },
  'gpt-6-luna': { input: 0.1, cached: 0.01, output: 0.5 },
  // https://platform.claude.com/docs/en/about-claude/pricing
  'claude-opus-5-6': { input: 4, cached: 0.2, cacheWrite: 5, output: 20 },
}

/**
 * Custo estimado da chamada, ou null se o modelo não estiver na tabela. `input`
 * é o total de entrada, com os tokens lidos e gravados no cache.
 */
export function estimateCostUsd(
  model: string,
  tokens: {
    input: number
    cached: number
    cacheWrite?: number
    output: number
  },
) {
  const price = pricing[model]
  if (!price) return null
  const cacheWrite = tokens.cacheWrite ?? 0
  return (
    ((tokens.input - tokens.cached - cacheWrite) * price.input +
      tokens.cached * price.cached +
      cacheWrite * (price.cacheWrite ?? price.input) +
      tokens.output * price.output) /
    1_000_000
  )
}

// Transcrição e voz ao vivo são cobradas por minuto, na mesma página de preços
const pricingPerMinute: Record<string, number> = {
  'gpt-transcribe': 0.0045,
  'gpt-live-1.2': 0.05,
}

/** Custo estimado do áudio, ou null se o modelo não estiver na tabela. */
export function estimateAudioCostUsd(model: string, seconds: number) {
  const price = pricingPerMinute[model]
  return price === undefined ? null : (seconds / 60) * price
}
