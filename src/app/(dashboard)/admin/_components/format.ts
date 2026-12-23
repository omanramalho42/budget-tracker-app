export const integer = new Intl.NumberFormat('pt-BR')
export const compact = new Intl.NumberFormat('pt-BR', {
  notation: 'compact',
  maximumFractionDigits: 1,
})
const usd = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'USD',
})
const smallUsd = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 4,
})

/** Uma leitura custa frações de centavo: duas casas mostrariam zero. */
export const formatUsd = (value: number) =>
  (value > 0 && value < 1 ? smallUsd : usd).format(value)

export const percent = (part: number, total: number) =>
  total ? `${Math.round((part / total) * 100)}%` : '—'

const date = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short' })
const dateTime = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'short',
  timeStyle: 'short',
})
export const formatDate = (iso: string | null) =>
  iso ? date.format(new Date(iso)) : '—'
export const formatDateTime = (iso: string) => dateTime.format(new Date(iso))

export async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Falha ao carregar (${response.status})`)
  return response.json()
}
