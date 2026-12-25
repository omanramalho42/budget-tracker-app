import 'server-only'
import { createHmac } from 'node:crypto'

import { LANGUAGE_NAMES, type Language } from '@/i18n/config'
import { diagnose, traitsOf, type Answers } from '@/lib/diagnosis'
import { prisma } from '@/lib/prisma'

const DAY = 86_400_000
/** Cada análise é paga: 3 por aparelho no mês. Os outros dois freiam abusos. */
const LIMITS = { visitor: 3, network: 20, everyone: 500 }

const hash = (value: string) =>
  createHmac('sha256', process.env.CLERK_SECRET_KEY ?? '')
    .update(value)
    .digest('hex')

/** Reserva um uso, ou responde false se algum limite acabou. */
async function reserve(visitor: string, ip: string) {
  const visitorHash = hash(visitor)
  const ipHash = hash(ip)
  const today = { gt: new Date(Date.now() - DAY) }
  return prisma.$transaction(async (tx) => {
    // um pedido por vez, para os simultâneos não passarem juntos do limite
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('quiz-analysis'))`
    await tx.quizAnalysis.deleteMany({
      where: { createdAt: { lt: new Date(Date.now() - 30 * DAY) } },
    })
    const [mine, network, everyone] = [
      await tx.quizAnalysis.count({ where: { visitorHash } }),
      await tx.quizAnalysis.count({ where: { ipHash, createdAt: today } }),
      await tx.quizAnalysis.count({ where: { createdAt: today } }),
    ]
    if (
      mine >= LIMITS.visitor ||
      network >= LIMITS.network ||
      everyone >= LIMITS.everyone
    )
      return false
    await tx.quizAnalysis.create({ data: { visitorHash, ipHash } })
    return true
  })
}

/** O que sai daqui para a IA: escolhas e proporções, sem nome e sem valores. */
function summary(answers: Answers) {
  const { goal, leak, debt, reserve, habit, people, incomeType } = answers
  const { impulse, saving, surprise, blocker, income } = answers
  const { left, score, profile, steps } = diagnose(answers)
  const percent = (value: number) =>
    Math.max(-999, Math.round((value / income) * 100))
  return {
    goal,
    leak,
    debt,
    reserve,
    habit,
    people,
    incomeType,
    impulse,
    saving,
    surprise,
    blocker,
    profile,
    score,
    traits: traitsOf(answers),
    essentialsPercentOfIncome: percent(answers.essentials),
    extrasPercentOfIncome: percent(answers.extras),
    leftPercentOfIncome: percent(left),
    firstStep: steps[0],
  }
}

const instructions = (language: Language) =>
  `You are Monny, the friendly mascot of a budgeting app. You receive a JSON summary of a person's quiz answers.
Write 2 or 3 short sentences, at most 60 words, in ${LANGUAGE_NAMES[language]}, speaking directly to the person.
Connect two or three answers that explain their situation, then say why firstStep helps them now, taking blocker into account.
firstStep means: record = write down upcoming expenses, cap = a monthly limit for their leakiest category, bill = import the card bill, left = finish the month with money left, save = put aside a first small amount.
Only use facts from the JSON. Never invent amounts, promise results, recommend investments, loans or products, or shame the person.
Do not assume gender. Plain text only: no greeting, markdown, emoji, lists or JSON key names.`

/** Texto da análise, ou null quando não há chave, saldo, limite ou resposta. */
export async function analyzeQuiz(
  answers: Answers,
  {
    visitor,
    ip,
    language,
  }: { visitor: string; ip: string; language: Language },
) {
  const key = process.env.DEEPSEEK_API_KEY
  if (!key || !(await reserve(visitor, ip))) return null
  const response = await fetch('https://api.deepseek.com/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'deepseek-flash',
      thinking: { type: 'disabled' },
      max_tokens: 300,
      messages: [
        { role: 'system', content: instructions(language) },
        { role: 'user', content: JSON.stringify(summary(answers)) },
      ],
    }),
    cache: 'no-store',
    signal: AbortSignal.timeout(9000),
  })
  if (!response.ok) throw new Error(`DeepSeek respondeu ${response.status}`)
  const choice = (await response.json()).choices?.[0]
  const text = String(choice?.message?.content ?? '')
    .replace(/[*_#`]/g, '')
    .trim()
  // cortada no meio ou longa demais, a frase pronta serve melhor
  return choice?.finish_reason === 'stop' && text && text.length <= 700
    ? text
    : null
}
