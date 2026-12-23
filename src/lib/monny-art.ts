export type MonnyMood = 'idle' | 'listening' | 'thinking' | 'speaking'

type MonnyArt = {
  body: string
  face: string
  /** Animações. Sem uma delas, o humor usa a imagem parada. */
  moods: Partial<Record<MonnyMood, string>>
}

const NORMAL: MonnyArt = {
  body: '/monny/monny.webp',
  face: '/monny/rosto.webp',
  moods: {
    listening: '/monny/ouvindo.webp',
    thinking: '/monny/digitando.webp',
    speaking: '/monny/falando.webp',
  },
}

const CHRISTMAS: MonnyArt = {
  body: '/monny/natal/monny.webp',
  face: '/monny/natal/rosto.webp',
  moods: {
    listening: '/monny/natal/ouvindo.webp',
    // não há versão natalina dele digitando
    thinking: '/monny/natal/ouvindo.webp',
    speaking: '/monny/natal/falando.webp',
  },
}

/** O gorro sai sozinho depois de 1º de janeiro de 2027. */
const CHRISTMAS_ENDS = Date.parse('2027-01-02T00:00:00-03:00')

export const monnyArt = (now = Date.now()) =>
  now < CHRISTMAS_ENDS ? CHRISTMAS : NORMAL
