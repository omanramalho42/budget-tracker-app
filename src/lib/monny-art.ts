export type MonnyMood =
  | 'idle'
  | 'listening'
  | 'thinking'
  | 'speaking'
  /** Acabou de dar a resposta. */
  | 'ready'

/** Animações. Sem uma delas, o humor usa a imagem parada. */
type Moods = Partial<Record<MonnyMood, string>>

/** As duas pastas têm os mesmos arquivos: em `natal`, o Monny usa o gorro. */
const artIn = (folder: string) => {
  const moods: Moods = {
    listening: `${folder}/ouvindo.webp`,
    thinking: `${folder}/pensando.webp`,
    speaking: `${folder}/falando.webp`,
    ready: `${folder}/pronto.webp`,
  }
  return {
    body: `${folder}/monny.webp`,
    face: `${folder}/rosto.webp`,
    moods,
    /** O Monny de cada nível de fogo, de apagado (0) a em chamas (7). */
    fire: (level: number) => `${folder}/fogo/${level}.webp`,
    /** Com a tocha, a cada semana completa da sequência. */
    torch: `${folder}/fogo/tocha.webp`,
    /** Em chamas, nos dias depois da primeira semana. */
    blaze: `${folder}/fogo/chamas.webp`,
    /** O Monny de cada nível de dinheiro, de 1 a 6. */
    money: (level: number) => `${folder}/nivel/${level}.webp`,
    trophy: `${folder}/conquista.webp`,
  }
}

const NORMAL = artIn('/monny')
const CHRISTMAS = artIn('/monny/natal')

/** O gorro sai sozinho depois de 1º de janeiro de 2027. */
const CHRISTMAS_ENDS = Date.parse('2027-01-02T00:00:00-03:00')

export const monnyArt = (now = Date.now()) =>
  now < CHRISTMAS_ENDS ? CHRISTMAS : NORMAL
