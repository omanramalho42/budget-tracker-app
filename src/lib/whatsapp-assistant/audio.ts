// Formatos de áudio do WhatsApp e do chat que a OpenAI transcreve. A extensão importa:
// é por ela que a API reconhece o formato. As mensagens de voz são OGG/Opus,
// e os navegadores gravam em WebM ou MP4.
const extensions: Record<string, string> = {
  'audio/ogg': 'ogg',
  'audio/mpeg': 'mp3',
  'audio/mp4': 'm4a',
  'audio/webm': 'webm',
}

export const audioTypes: ReadonlySet<string> = new Set(Object.keys(extensions))

// um pedido falado é curto. Em uma mensagem de voz, dá mais de 5 minutos
export const MAX_AUDIO_BYTES = 2 * 1024 * 1024

export const audioFileName = (type: string) => `audio.${extensions[type]}`

/** "audio/ogg; codecs=opus" → "audio/ogg" */
export const baseMediaType = (value: string | undefined) =>
  (value ?? '').split(';')[0].trim().toLowerCase()

/** Texto ouvido, ou null se não houver fala (só ruído ou pontuação). */
export function cleanTranscript(text: string, max = 1000) {
  const clean = text.replace(/\s+/g, ' ').trim()
  return /[a-z0-9À-ÿ]/i.test(clean) ? clean.slice(0, max) : null
}
