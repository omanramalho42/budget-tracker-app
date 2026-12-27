import type { Language } from '@/i18n/config'

/** Pensa e escreve todas as respostas, no chat e na voz. */
export const CHAT_MODEL = 'claude-opus-5-6'
/** Escuta e fala ao vivo; o que dizer sobre finanças vem do CHAT_MODEL. */
export const VOICE_MODEL = 'gpt-live-1.2'

export const ASSISTANT_NAME = 'Monny'

// Voz do Monny em cada idioma, da lista em
// https://developers.openai.com/api/docs/guides/live-conversations
export const VOICES: Record<Language, string> = {
  pt: 'tempo',
  en: 'meridian',
  es: 'destello',
}

export const MAX_QUESTION_LENGTH = 1000
/** Duração de um áudio no chat e tamanho da transcrição dele. */
export const MAX_AUDIO_SECONDS = 120
export const MAX_AUDIO_TEXT_LENGTH = 3000
/** Mensagens anteriores enviadas com cada pergunta. */
export const HISTORY_LIMIT = 60

export const MAX_CALL_MINUTES = 15
/** De quanto em quanto tempo o navegador avisa que a chamada continua. */
export const PING_SECONDS = 20
