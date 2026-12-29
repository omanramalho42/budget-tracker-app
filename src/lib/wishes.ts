// Datas e perguntas da lista de desejos. Sem rede nem banco, para poder ser
// testado e usado também na tela.
import { formatDay, parseDay } from '@/lib/reminders'

const DAY_MS = 86_400_000
/** O Monny pergunta uma vez por mês. */
export const ASK_EVERY_DAYS = 30
/** Quem queria comprar logo é perguntado alguns dias depois. */
const FIRST_ASK_DAYS = 3
/** Por quanto tempo a pergunta fica em destaque, e a ligação a repete. */
export const ASK_OPEN_MS = 10 * DAY_MS

export const MAX_WISHES = 200
/** Fotos guardadas por produto comprado. */
export const MAX_PROOFS = 6
/** Meses de garantia oferecidos na compra. */
export const WARRANTIES = [0, 3, 12, 24, 36]

export const WISH_TIMES = [
  'today',
  'week',
  'month',
  'quarter',
  'half',
  'someday',
] as const
export type WishTime = (typeof WISH_TIMES)[number]

const MONTHS = { month: 1, quarter: 3, half: 6 } as const

const addDays = (day: string, days: number) =>
  formatDay(new Date(parseDay(day).getTime() + days * DAY_MS))

/** O mesmo dia, meses depois; 31 vira o último dia nos meses mais curtos. */
export function addMonths(day: string, months: number) {
  const [year, month, date] = day.split('-').map(Number)
  const last = new Date(Date.UTC(year, month + months, 0)).getUTCDate()
  return formatDay(
    new Date(Date.UTC(year, month - 1 + months, Math.min(date, last))),
  )
}

/** Dia em que a pessoa pretende comprar; null: sem pressa. */
export function wishDay(time: WishTime, today: string) {
  if (time === 'someday') return null
  if (time === 'today') return today
  if (time === 'week') return addDays(today, 7)
  return addMonths(today, MONTHS[time])
}

/**
 * Primeira pergunta: no dia em que ela pretendia comprar, sem passar de um mês
 * nem vir antes de três dias.
 */
export function firstAsk(wantedAt: string | null, today: string) {
  const earliest = addDays(today, FIRST_ASK_DAYS)
  const latest = addDays(today, ASK_EVERY_DAYS)
  if (!wantedAt || wantedAt > latest) return latest
  return wantedAt < earliest ? earliest : wantedAt
}

export const nextAsk = (today: string) => addDays(today, ASK_EVERY_DAYS)

/** Quanto guardar por mês até o dia da compra; null se ele já chegou. */
export function monthlySaving(price: number, wantedAt: string, today: string) {
  if (wantedAt <= today) return null
  const months = Math.max(
    1,
    Math.round(
      (parseDay(wantedAt).getTime() - parseDay(today).getTime()) / DAY_MS / 30,
    ),
  )
  return Math.ceil((price / months) * 100) / 100
}

/** A pergunta do mês ainda espera resposta. */
export const isAsking = (
  wish: { status: string; remind: boolean; askedAt: Date | null },
  now = Date.now(),
) =>
  wish.status === 'wanted' &&
  wish.remind &&
  wish.askedAt !== null &&
  now - wish.askedAt.getTime() < ASK_OPEN_MS
