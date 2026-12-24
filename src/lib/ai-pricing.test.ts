import assert from 'node:assert/strict'
import test from 'node:test'
import { estimateAudioCostUsd, estimateCostUsd } from './ai-pricing'

test('cobra tokens em cache pelo preço menor', () => {
  const cost = estimateCostUsd('gpt-4o-mini', {
    input: 1_000_000,
    cached: 400_000,
    output: 100_000,
  })
  // 0,6 × 0,15 + 0,4 × 0,075 + 0,1 × 0,60
  assert.ok(Math.abs(cost! - 0.18) < 1e-9)
})

test('não inventa preço de modelo desconhecido', () => {
  assert.equal(
    estimateCostUsd('outro', { input: 1, cached: 0, output: 1 }),
    null,
  )
})

test('cobra a transcrição pela duração do áudio', () => {
  const cost = estimateAudioCostUsd('gpt-transcribe', 30)
  assert.ok(Math.abs(cost! - 0.00225) < 1e-9)
  assert.equal(estimateAudioCostUsd('outro', 30), null)
})

test('cobra à parte os tokens gravados no cache do Claude', () => {
  assert.equal(
    estimateCostUsd('claude-opus-5-6', {
      input: 3_000_000,
      cached: 1_000_000,
      cacheWrite: 1_000_000,
      output: 1_000_000,
    }),
    4 + 0.2 + 5 + 20,
  )
})
