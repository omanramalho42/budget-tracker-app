import assert from 'node:assert/strict'
import test from 'node:test'
import type OpenAI from 'openai'
import { readScanStream } from './scan-stream'

type Chunk = OpenAI.Chat.Completions.ChatCompletionChunk

test('lê o consumo, que chega sozinho depois do fim da resposta', async () => {
  async function* chunks() {
    yield { choices: [{ delta: { content: '{"items":[{}]}' } }] }
    yield { choices: [{ delta: {}, finish_reason: 'stop' }] }
    yield { choices: [], usage: { prompt_tokens: 10, completion_tokens: 2 } }
  }
  let usage: OpenAI.CompletionUsage | undefined
  const data = await readScanStream(
    chunks() as unknown as AsyncIterable<Chunk>,
    () => {},
    (value) => (usage = value),
  )
  assert.deepEqual(data, { items: [{}] })
  assert.equal(usage?.prompt_tokens, 10)
})
