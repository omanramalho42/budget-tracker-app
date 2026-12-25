import 'server-only'
import { createHmac, timingSafeEqual } from 'node:crypto'
import { cookies } from 'next/headers'

import { offerMinutes } from '@/lib/plan-catalog'
import { prisma } from '@/lib/prisma'

const COOKIE = 'budget-tracker-quiz-offer'
/** Por quanto tempo o fim da oferta é lembrado, para ela não recomeçar. */
const REMEMBER = 30 * 86_400

const sign = (start: string) =>
  createHmac('sha256', process.env.CLERK_SECRET_KEY ?? '')
    .update(`quiz-offer:${start}`)
    .digest('base64url')

/** Quando a oferta deste navegador termina. O horário é assinado pelo servidor. */
function savedEnd() {
  const [start = '', signature = ''] = (
    cookies().get(COOKIE)?.value ?? ''
  ).split('.')
  const given = Buffer.from(signature)
  const expected = Buffer.from(sign(start))
  if (given.length !== expected.length || !timingSafeEqual(given, expected))
    return null
  return Number(start) + offerMinutes * 60_000
}

/** O desconto é da primeira assinatura da conta. */
const subscribedBefore = async (userId: string) =>
  (await prisma.planSubscription.findFirst({
    where: { userId },
    select: { id: true },
  })) !== null

/** Fim da oferta em vigor, em milissegundos. Nulo se não há oferta. */
export async function quizOfferEnd(userId: string | null) {
  const end = savedEnd()
  if (!end || end <= Date.now()) return null
  return userId && (await subscribedBefore(userId)) ? null : end
}

/** Começa a oferta ao terminar o quiz. Refazer o quiz não começa outra. */
export async function beginQuizOffer(userId: string | null) {
  if (savedEnd()) return quizOfferEnd(userId)
  if (userId && (await subscribedBefore(userId))) return null
  const start = String(Date.now())
  cookies().set(COOKIE, `${start}.${sign(start)}`, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: REMEMBER,
  })
  return Number(start) + offerMinutes * 60_000
}
