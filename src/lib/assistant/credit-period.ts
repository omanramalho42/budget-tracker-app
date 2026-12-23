// Os créditos renovam no dia 1º, à meia-noite no Brasil, que não tem mais
// horário de verão.
const BRAZIL_OFFSET_MS = 3 * 60 * 60 * 1000

function monthStart(now: Date, offset: number) {
  const local = new Date(now.getTime() - BRAZIL_OFFSET_MS)
  return new Date(
    Date.UTC(local.getUTCFullYear(), local.getUTCMonth() + offset, 1) +
      BRAZIL_OFFSET_MS,
  )
}

export const periodStart = (now: Date) => monthStart(now, 0)
export const nextRenewal = (now: Date) => monthStart(now, 1)
