// Quanto guardar para juntar um valor em N vezes, ou em quantas vezes se chega
// lá guardando X. É cálculo puro, para poder ser testado.
import { formatDay, parseDay } from '@/lib/reminders'

export const MAX_INSTALLMENTS = 120
const DAY_MS = 86_400_000

/**
 * Último dia do mês da última parcela. A deste mês já conta, como na conta do
 * Cofrinho, então 1 vez termina neste mês.
 */
export function lastInstallmentDay(count: number, today: string) {
  const [year, month] = today.split('-').map(Number)
  return formatDay(new Date(Date.UTC(year, month - 1 + count, 0)))
}

export function planInstallments(total: number, count: number, today: string) {
  const cents = Math.round(total * 100)
  const times = Math.min(MAX_INSTALLMENTS, Math.max(1, Math.round(count)))
  const endDay = lastInstallmentDay(times, today)
  const days =
    (parseDay(endDay).getTime() - parseDay(today).getTime()) / DAY_MS + 1
  // para cima: arredondar para baixo deixaria faltando no fim
  const split = (parts: number) => Math.ceil(cents / Math.max(1, parts)) / 100
  return {
    count: times,
    endDay,
    monthly: split(times),
    weekly: split(Math.ceil(days / 7)),
  }
}

/** Em quantos meses se junta o total; null se passar do limite. */
export function installmentsFor(total: number, monthly: number) {
  const each = Math.round(monthly * 100)
  if (each <= 0) return null
  const count = Math.max(1, Math.ceil(Math.round(total * 100) / each))
  return count > MAX_INSTALLMENTS ? null : count
}
