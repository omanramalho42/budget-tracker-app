// Nome de produto de cupom → algo comparável. Cálculo puro, sem banco.

export type Product = {
  /** Palavras, com espaço no começo e no fim: " arroz branco camil " */
  key: string
  /** Tamanho em g, ml ou un. null se o nome não disser. */
  size: number | null
  sizeUnit: 'g' | 'ml' | 'un' | null
}

const units: Record<string, { unit: 'g' | 'ml' | 'un'; factor: number }> = {
  kg: { unit: 'g', factor: 1000 },
  g: { unit: 'g', factor: 1 },
  gr: { unit: 'g', factor: 1 },
  l: { unit: 'ml', factor: 1000 },
  lt: { unit: 'ml', factor: 1000 },
  litro: { unit: 'ml', factor: 1000 },
  litros: { unit: 'ml', factor: 1000 },
  ml: { unit: 'ml', factor: 1 },
  un: { unit: 'un', factor: 1 },
  und: { unit: 'un', factor: 1 },
}

// abreviações comuns em cupons que não são o começo da palavra inteira
const abbreviations: Record<string, string> = {
  refri: 'refrigerante',
  gasol: 'gasolina',
  mac: 'macarrao',
  choc: 'chocolate',
  det: 'detergente',
  fgo: 'frango',
  qjo: 'queijo',
  bco: 'branco',
  desn: 'desnatado',
  sab: 'sabao',
}
const noise = new Set([
  'de',
  'da',
  'do',
  'com',
  'e',
  'c',
  'em',
  'tp',
  'pct',
  'cx',
])

export function parseProduct(name: string): Product {
  let text = ` ${name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/(\d),(\d)/g, '$1.$2')} `
  let size: number | null = null
  let sizeUnit: Product['sizeUnit'] = null
  const unitNames = Object.keys(units).join('|')
  text = text.replace(
    new RegExp(
      `(?:(\\d+)\\s*x\\s*)?(\\d+(?:\\.\\d+)?)\\s*(${unitNames})(?![a-z0-9])`,
      'g',
    ),
    (_, times, amount, unit) => {
      const { unit: base, factor } = units[unit]
      // "2L 6un": o peso ou volume diz mais que a contagem
      if (size === null || sizeUnit === 'un') {
        size =
          Math.round(Number(times ?? 1) * Number(amount) * factor * 100) / 100
        sizeUnit = base
      }
      return ' '
    },
  )
  // vendido a granel: o preço é por quilo
  if (size === null && /[^a-z]kg[^a-z]/.test(text)) {
    size = 1000
    sizeUnit = 'g'
  }
  const words = text
    .split(/[^a-z0-9]+/)
    .filter(
      (word) => word && !noise.has(word) && !units[word] && !/^\d+$/.test(word),
    )
    .map((word) => abbreviations[word] ?? word)
  return { key: ` ${words.join(' ')} `, size, sizeUnit }
}

const wordsOf = (key: string) => key.trim().split(' ').filter(Boolean)

// Cupons abreviam ("integ") e variam o plural. Palavras curtas ficam de fora:
// "ovo" não é "ovomaltine", nem "sal" é "salame"
function sameWord(a: string, b: string) {
  const [short, long] = a.length <= b.length ? [a, b] : [b, a]
  return (
    long === short ||
    long === `${short}s` ||
    long === `${short}es` ||
    (short.length >= 5 && long.startsWith(short))
  )
}

/** O produto atende ao que foi pedido? Todas as palavras precisam aparecer. */
export function matches(query: Product, product: Product) {
  const wanted = wordsOf(query.key)
  const found = wordsOf(product.key)
  if (!wanted.length) return false
  if (!wanted.every((word) => found.some((other) => sameWord(word, other))))
    return false
  // "leite" não é "pão de leite": uma palavra só precisa ser a primeira
  if (wanted.length === 1 && !sameWord(wanted[0], found[0])) return false
  return query.size === null || sameSize(query, product)
}

export const sameSize = (a: Product, b: Product) =>
  a.size === b.size && a.sizeUnit === b.sizeUnit

/** Trecho que o banco usa para achar candidatos: o começo da maior palavra. */
export function searchFragment(query: Product) {
  const longest = wordsOf(query.key).sort((a, b) => b.length - a.length)[0]
  return longest && longest.length >= 3 ? longest.slice(0, 3) : null
}

export function sizeLabel({ size, sizeUnit }: Product) {
  if (size === null) return null
  if (sizeUnit === 'g' && size >= 1000) return `${size / 1000} kg`
  if (sizeUnit === 'ml' && size >= 1000) return `${size / 1000} L`
  return `${size} ${sizeUnit}`
}

export type FuelKind = 'gasolina' | 'etanol' | 'diesel'

/** Combustível comum, com preço por litro plausível. */
export function isFuel(kind: FuelKind, key: string, priceCents: number) {
  const words = wordsOf(key)
  return (
    words.some((word) => sameWord(word, kind)) &&
    !words.some((word) => /^(adit|podium|premium|grid)/.test(word)) &&
    priceCents >= 200 &&
    priceCents <= 1500
  )
}
