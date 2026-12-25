// Foto do comprovante ou da nota de um lançamento. É cálculo puro (sem rede nem
// banco), para poder ser testado.

/** Fotos devolvidas de uma vez, no chat e no WhatsApp. */
export const MAX_RECEIPTS = 3

const UPLOAD = '/image/upload/'

/** Só o que o próprio app guardou: o endereço vem do formulário. */
export function isReceiptPhoto(url: string | null): url is string {
  if (!url || !URL.canParse(url)) return false
  const { protocol, host, pathname } = new URL(url)
  return (
    protocol === 'https:' &&
    host === 'res.cloudinary.com' &&
    pathname.includes(UPLOAD)
  )
}

/**
 * A mesma foto em JPG e com no máximo `width` de largura. O WhatsApp não mostra
 * WEBP e recusa fotos acima de 5 MB.
 */
export function receiptPhotoAt(url: string, width: number) {
  // página de um PDF: já é um JPG, e outra transformação antes perderia a página
  if (/\/image\/upload\/(?:[^/]+\/)*pg_\d/.test(url)) return url
  return url.replace(UPLOAD, `${UPLOAD}c_limit,f_jpg,q_auto,w_${width}/`)
}

/** Mensagem do WhatsApp que deu origem ao lançamento. */
export const whatsappMessageOf = (fingerprint: string | null) =>
  /^whatsapp:((?:SM|MM)[a-fA-F0-9]{32})(?::|$)/.exec(fingerprint ?? '')?.[1] ??
  null

export type ReceiptFilter = {
  /** Loja, pessoa, produto ou categoria. */
  search?: string | null
  amount?: number | null
}

export type ReceiptEntry = {
  description: string
  sourceRefLabel: string | null
  amount: number
  category: { name: string }
  items: { name: string }[]
}

const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()

// palavras do pedido que não dizem de qual nota se trata
const FILLER = new Set(
  'a o as os e de da do das dos no na nos nas em um uma com para the of from at in el la los las del y nota notas fiscal cupom recibo comprovante foto imagem compra receipt invoice factura photo'.split(
    ' ',
  ),
)

const wordsOf = (text: string) => plain(text).match(/[\p{L}\p{N}]+/gu) ?? []

/** Sem diferenciar acentos: "são luiz" acha "SUPER MERCADINHOS SAO LUIZ". */
export function matchesReceipt(entry: ReceiptEntry, filter: ReceiptFilter) {
  if (filter.amount && Math.abs(entry.amount - filter.amount) >= 0.005)
    return false
  const words = wordsOf(filter.search ?? '').filter((word) => !FILLER.has(word))
  if (!words.length) return true
  const text = plain(
    [
      entry.description,
      entry.sourceRefLabel ?? '',
      entry.category.name,
      ...entry.items.map(({ name }) => name),
    ].join(' '),
  )
  return words.every((word) => text.includes(word))
}
