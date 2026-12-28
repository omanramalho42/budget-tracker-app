import { todayIn } from '@/lib/reminders'

/** O tema aparece de 20 de dezembro a 3 de janeiro, no dia do Brasil. */
const FIRST_DAY = '12-20'
const LAST_DAY = '01-03'

/** Ano que está chegando ou acabou de chegar; null fora da época. */
export function newYearSeason(now = new Date()) {
  const today = todayIn('America/Fortaleza', now)
  const year = Number(today.slice(0, 4))
  const day = today.slice(5)
  if (day >= FIRST_DAY) return year + 1
  return day <= LAST_DAY ? year : null
}

/** Quanto falta para a meia-noite de 1º de janeiro; null se já passou. */
export function untilNewYear(year: number, now = new Date()) {
  // no relógio de quem vê a página: é à meia-noite dela que o ano vira
  const left = Math.ceil(
    (new Date(year, 0, 1).getTime() - now.getTime()) / 1000,
  )
  if (left <= 0) return null
  return {
    days: Math.floor(left / 86_400),
    hours: Math.floor(left / 3600) % 24,
    minutes: Math.floor(left / 60) % 60,
    seconds: left % 60,
  }
}
