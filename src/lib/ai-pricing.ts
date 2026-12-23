// Preço em dólares por milhão de tokens, conferido em 23/12/2026:
// https://developers.openai.com/api/docs/pricing
const pricing: Record<
  string,
  { input: number; cached: number; output: number }
> = {
  'gpt-4o-mini': { input: 0.15, cached: 0.075, output: 0.6 },
  'gpt-6-luna': { input: 0.1, cached: 0.01, output: 0.5 },
}

/** Custo estimado da chamada, ou null se o modelo não estiver na tabela. */
export function estimateCostUsd(
  model: string,
  tokens: { input: number; cached: number; output: number },
) {
  const price = pricing[model]
  if (!price) return null
  return (
    ((tokens.input - tokens.cached) * price.input +
      tokens.cached * price.cached +
      tokens.output * price.output) /
    1_000_000
  )
}

// Transcrição é cobrada por minuto de áudio, na mesma página de preços
const pricingPerMinute: Record<string, number> = {
  'gpt-transcribe': 0.0045,
}

/** Custo estimado do áudio, ou null se o modelo não estiver na tabela. */
export function estimateAudioCostUsd(model: string, seconds: number) {
  const price = pricingPerMinute[model]
  return price === undefined ? null : (seconds / 60) * price
}
