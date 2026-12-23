export const money = (cents: number) =>
  (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

/** "2026-12-01" → "01/12/2026", sem passar por fuso horário. */
export const day = (date: string) => date.split('-').reverse().join('/')

export const distance = (km: number) =>
  km < 1
    ? `${Math.round(km * 1000)} m`
    : `${km.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} km`

export const duration = (minutes: number) => {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (!hours) return `${minutes} min`
  return rest ? `${hours} h ${rest} min` : `${hours} h`
}

export const place = (...parts: (string | null)[]) =>
  parts.filter(Boolean).join(', ')
