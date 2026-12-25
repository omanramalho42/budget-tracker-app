/** O que se ouve na chamada agora. Os tempos são em ms, no mesmo relógio. */
type Signals = {
  now: number
  /** Última vez que a voz do Monny soou. Zero se ainda não soou. */
  loudAt: number
  /** Quando a resposta pedida ao servidor foi entregue para ele falar. */
  answeredAt?: number
  /** Há uma pergunta esperando a resposta do servidor. */
  waiting: boolean
}

export type LiveStatus =
  | 'listening'
  | 'thinking'
  | 'speaking'
  /** Falando a resposta pedida ao servidor. */
  | 'answering'
  /** Acabou de dar a resposta. */
  | 'ready'

/** Pausa que ainda faz parte da fala. */
const PAUSE = 500
/** Dentro de uma resposta longa, as pausas entre as frases são maiores. */
const ANSWER_PAUSE = 1000
const READY = 2600
/** Se a voz não começar depois disso, ele volta a ouvir. */
const VOICE_LIMIT = 5000

export function liveStatus({
  now,
  loudAt,
  answeredAt,
  waiting,
}: Signals): LiveStatus {
  const quiet = loudAt > 0 ? now - loudAt : Infinity
  if (waiting || answeredAt === undefined)
    return quiet < PAUSE ? 'speaking' : waiting ? 'thinking' : 'listening'
  if (loudAt <= answeredAt)
    return now - answeredAt < VOICE_LIMIT ? 'thinking' : 'listening'
  if (quiet < ANSWER_PAUSE) return 'answering'
  return quiet < ANSWER_PAUSE + READY ? 'ready' : 'listening'
}
