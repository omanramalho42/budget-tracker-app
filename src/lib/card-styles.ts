// Visual dos cartões e bancos. As artes ficam em public/cartoes e deixam calmas
// as áreas de texto: topo direito, meio à esquerda e embaixo à esquerda.
type Art = {
  /** Cor das letras. */
  ink: string
  /** Cor da arte atrás das letras. */
  base: string
}

export const CARD_ARTS = {
  tesouro: { ink: '#ffffff', base: '#121214' },
  'cedula-pop': { ink: '#24030f', base: '#ff64a4' },
  'jardim-prata': { ink: '#111114', base: '#d0d1d6' },
  'jardim-noturno': { ink: '#f3e4d3', base: '#08090a' },
  'cedula-papel': { ink: '#0f1505', base: '#93b35c' },
  vortice: { ink: '#fff4e3', base: '#0b0402' },
  holografico: { ink: '#ffffff', base: '#121215' },
  'arco-iris': { ink: '#0d2247', base: '#f8fafb' },
} as const satisfies Record<string, Art>

export type CardArt = keyof typeof CARD_ARTS

export const CARD_ART_NAMES = Object.keys(CARD_ARTS) as [CardArt, ...CardArt[]]

/** `cor` pinta o cartão inteiro com a cor escolhida. Sem estilo, é o clássico. */
export const CARD_STYLES = ['cor', ...CARD_ART_NAMES] as const
export type CardStyle = (typeof CARD_STYLES)[number]

export const isCardArt = (style?: string | null): style is CardArt =>
  !!style && Object.prototype.hasOwnProperty.call(CARD_ARTS, style)

export const cardArtUrl = (art: CardArt) => `/cartoes/${art}.webp`

const DARK_INK = '#000000'
const LIGHT_INK = '#ffffff'
const CLASSIC_BASE = '#27272a'

const HEX = /^#[0-9a-f]{6}$/i
const channels = (hex: string) =>
  [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16))

function luminance(hex: string) {
  const [r, g, b] = channels(hex).map((value) => {
    const c = value / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Contraste entre duas cores pela regra da WCAG, de 1 a 21. */
export function contrast(a: string, b: string) {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y)
  return (high + 0.05) / (low + 0.05)
}

/** Preto ou branco: o que der para ler melhor sobre a cor. */
export const inkFor = (color: string) =>
  contrast(color, DARK_INK) >= contrast(color, LIGHT_INK) ? DARK_INK : LIGHT_INK

/** Clareia a cor até ela aparecer sobre um fundo escuro. */
function visibleOnDark(color: string, base: string) {
  for (let mix = 0; mix < 1; mix += 0.1) {
    const lighter =
      '#' +
      channels(color)
        .map((c) => Math.round(c + (255 - c) * mix))
        .map((c) => c.toString(16).padStart(2, '0'))
        .join('')
    if (contrast(lighter, base) >= 3) return lighter
  }
  return LIGHT_INK
}

/** Cores do cartão para um estilo. Um estilo desconhecido vira o clássico. */
export function cardLook(style: string | null | undefined, rawColor: string) {
  const color = HEX.test(rawColor) ? rawColor : '#8b5cf6'
  if (isCardArt(style)) {
    const { ink, base } = CARD_ARTS[style]
    return {
      kind: 'art' as const,
      image: cardArtUrl(style),
      ink,
      base,
      accent: ink,
      // uma arte quase branca sumiria como borda no tema claro
      border: contrast(base, LIGHT_INK) < 1.5 ? ink : base,
    }
  }
  if (style === 'cor') {
    const ink = inkFor(color)
    return { kind: 'solid' as const, ink, base: color, accent: ink }
  }
  return {
    kind: 'classic' as const,
    ink: LIGHT_INK,
    base: CLASSIC_BASE,
    accent: visibleOnDark(color, CLASSIC_BASE),
  }
}
