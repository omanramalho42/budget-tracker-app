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
  moods: { thinking: '/monny/digitando.webp' },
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

/** O gorro sai sozinho depois do Dia de Reis (6 de janeiro de 2027). */
const CHRISTMAS_ENDS = Date.parse('2027-01-07T00:00:00-03:00')

export const monnyArt = (now = Date.now()) =>
  now < CHRISTMAS_ENDS ? CHRISTMAS : NORMAL
