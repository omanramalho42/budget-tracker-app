import type OpenAI from 'openai'

// Os dois formatos têm um objeto raiz e uma lista de objetos, um por item.
// Conte objetos completos mesmo quando uma string ou escape atravessa chunks.
export async function readScanStream(
  stream: AsyncIterable<OpenAI.Chat.Completions.ChatCompletionChunk>,
  progress: (done: number, active: number) => void,
  onUsage?: (usage: OpenAI.CompletionUsage) => void,
) {
  let json = ''
  let quoted = false
  let escaped = false
  let depth = 0
  let done = 0
  let finished = false
  for await (const chunk of stream) {
    // vem sozinho, no último chunk
    if (chunk.usage) onUsage?.(chunk.usage)
    const choice = chunk.choices[0]
    if (!choice) continue
    const text = choice.delta.content || ''
    json += text
    for (const char of text) {
      if (escaped) escaped = false
      else if (quoted && char === '\\') escaped = true
      else if (char === '"') quoted = !quoted
      else if (!quoted && char === '{') {
        if (++depth === 2) progress(done, 1)
      } else if (!quoted && char === '}') {
        if (depth-- === 2) progress(++done, 0)
      }
    }
    if (choice.finish_reason === 'stop') finished = true
  }
  if (!finished) throw new Error('Análise interrompida')
  return JSON.parse(json)
}
