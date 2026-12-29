// Datas da fatura de um cartão a partir dos dias de fechamento e vencimento.
// Dia 29, 30 ou 31 em um mês mais curto vira o último dia daquele mês.

function clampToMonth(year: number, month: number, day: number) {
  const lastDay = new Date(year, month + 1, 0).getDate()
  return new Date(year, month, Math.min(day, lastDay))
}

export function getNextInvoiceDates(
  closingDay: number,
  dueDay: number,
  from: Date = new Date(),
) {
  const today = new Date(from.getFullYear(), from.getMonth(), from.getDate())

  let closing = clampToMonth(today.getFullYear(), today.getMonth(), closingDay)
  if (closing < today) {
    closing = clampToMonth(
      today.getFullYear(),
      today.getMonth() + 1,
      closingDay,
    )
  }

  // o vencimento é o primeiro dia de vencimento depois do fechamento
  let due = clampToMonth(closing.getFullYear(), closing.getMonth(), dueDay)
  if (due <= closing) {
    due = clampToMonth(closing.getFullYear(), closing.getMonth() + 1, dueDay)
  }

  return { closing, due }
}

export function formatDayMonth(date: Date, locale: string) {
  return date
    .toLocaleDateString(locale, { day: '2-digit', month: 'short' })
    .replace('.', '')
}

export function padDay(day?: number | null) {
  return day ? String(day).padStart(2, '0') : '--'
}

/**
 * Quanto do limite está em uso e quanto sobra. `left` fica negativo quando os
 * gastos passam do limite: é o valor excedido.
 */
export function limitUsage(balance: number, creditLimit: number) {
  const cents = (value: number) => Math.round(value * 100)
  const used = Math.max(0, -cents(balance))
  return { used: used / 100, left: (cents(creditLimit) - used) / 100 }
}
