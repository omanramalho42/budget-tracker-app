import 'server-only'

import { createHmac, timingSafeEqual } from 'node:crypto'
import { appUrl } from '@/lib/app-url'
import { prisma } from '@/lib/prisma'

export type EmailKind = 'alerts' | 'news'

function secret() {
  const value =
    process.env.EMAIL_UNSUBSCRIBE_SECRET || process.env.CLERK_SECRET_KEY
  if (!value)
    throw new Error('Configure EMAIL_UNSUBSCRIBE_SECRET ou CLERK_SECRET_KEY')
  return value
}

function sign(payload: string) {
  return createHmac('sha256', secret()).update(payload).digest('base64url')
}

/** O instante da ativação invalida links antigos depois de uma nova inscrição. */
export function emailUnsubscribeUrl(
  userId: string,
  kind: EmailKind,
  enabledAt: Date,
) {
  const payload = Buffer.from(
    JSON.stringify({ userId, kind, at: enabledAt.toISOString() }),
  ).toString('base64url')
  return appUrl(
    `/api/email/unsubscribe?token=${encodeURIComponent(`${payload}.${sign(payload)}`)}`,
  )
}

function parse(token: string) {
  const [payload, signature, extra] = token.split('.')
  if (!payload || !signature || extra || payload.length > 1024) return null
  const expected = Buffer.from(sign(payload))
  const actual = Buffer.from(signature)
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected))
    return null
  try {
    const data: unknown = JSON.parse(
      Buffer.from(payload, 'base64url').toString('utf8'),
    )
    if (!data || typeof data !== 'object') return null
    const { userId, kind, at } = data as Record<string, unknown>
    if (
      typeof userId !== 'string' ||
      !userId ||
      (kind !== 'alerts' && kind !== 'news') ||
      typeof at !== 'string' ||
      Number.isNaN(Date.parse(at))
    )
      return null
    return { userId, kind, at }
  } catch {
    return null
  }
}

export async function unsubscribeEmail(token: string) {
  const data = parse(token)
  if (!data) return false
  const field = data.kind === 'alerts' ? 'emailEnabledAt' : 'newsEnabledAt'
  const result = await prisma.budgetNotificationPreference.updateMany({
    where: { userId: data.userId, [field]: new Date(data.at) },
    data: { [field]: null },
  })
  return result.count > 0
}

export function validEmailUnsubscribeToken(token: string) {
  return Boolean(parse(token))
}
