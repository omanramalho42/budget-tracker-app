export type Turn = { role: 'user' | 'assistant'; content: string }

/**
 * Junta um pedaço da transcrição à última fala. Falas antes de `sent` já foram
 * gravadas no servidor, então o texto novo começa outra.
 */
export function appendDelta(
  turns: Turn[],
  role: Turn['role'],
  delta: string,
  sent: number,
): Turn[] {
  const last = turns.at(-1)
  if (last?.role === role && turns.length > sent) {
    return [...turns.slice(0, -1), { role, content: last.content + delta }]
  }
  return delta.trim() ? [...turns, { role, content: delta.trimStart() }] : turns
}

/**
 * Divide a resposta em partes que cabem em um envio à sessão de voz, que
 * aceita até 500 tokens, de preferência no fim de uma frase.
 */
export function splitForSpeech(text: string, max = 900) {
  const parts: string[] = []
  let rest = text.trim()
  while (rest.length > max) {
    const slice = rest.slice(0, max)
    const sentence = Math.max(
      slice.lastIndexOf('. '),
      slice.lastIndexOf('! '),
      slice.lastIndexOf('? '),
    )
    const cut =
      sentence > 0 ? sentence + 1 : Math.max(slice.lastIndexOf(' '), 0) || max
    parts.push(rest.slice(0, cut).trim())
    rest = rest.slice(cut).trim()
  }
  if (rest) parts.push(rest)
  return parts
}

/** As mensagens para o Claude começam e terminam na pessoa. */
export function trimToQuestion(turns: Turn[]) {
  const first = turns.findIndex(({ role }) => role === 'user')
  const last = turns.findLastIndex(({ role }) => role === 'user')
  return first < 0 ? [] : turns.slice(first, last + 1)
}
