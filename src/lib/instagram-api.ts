import { createHmac, timingSafeEqual } from 'node:crypto'
import { z } from 'zod'

const API = 'https://graph.instagram.com/v26.0'

/** Sem as quatro variáveis, a integração fica fora do ar e nada é enviado. */
export function instagramConfig() {
  const {
    INSTAGRAM_ACCOUNT_ID: accountId,
    INSTAGRAM_ACCESS_TOKEN: accessToken,
    INSTAGRAM_APP_SECRET: appSecret,
    INSTAGRAM_VERIFY_TOKEN: verifyToken,
  } = process.env
  return accountId && accessToken && appSecret && verifyToken
    ? { accountId, accessToken, appSecret, verifyToken }
    : null
}

export function validSignature(
  body: string,
  signature: string | null,
  appSecret: string,
) {
  const expected = Buffer.from(
    `sha256=${createHmac('sha256', appSecret).update(body).digest('hex')}`,
  )
  const received = Buffer.from(signature ?? '')
  return (
    expected.length === received.length && timingSafeEqual(expected, received)
  )
}

const Comment = z.object({
  id: z.string().min(1),
  text: z.string(),
  from: z.object({ id: z.string().min(1), username: z.string().min(1) }),
})
export type InstagramComment = z.infer<typeof Comment>

const Notification = z.object({
  object: z.literal('instagram'),
  entry: z.array(
    z.object({
      id: z.string(),
      changes: z
        .array(z.object({ field: z.string(), value: z.unknown() }))
        .default([]),
    }),
  ),
})

/** Comentários de outras pessoas nos posts da conta. O resto do aviso é ignorado. */
export function readComments(
  payload: unknown,
  accountId: string,
): InstagramComment[] {
  const notification = Notification.safeParse(payload)
  if (!notification.success) return []
  return notification.data.entry
    .filter(({ id }) => id === accountId)
    .flatMap(({ changes }) => changes)
    .filter(({ field }) => field === 'comments')
    .flatMap(({ value }) => {
      const comment = Comment.safeParse(value)
      return comment.success && comment.data.from.id !== accountId
        ? [comment.data]
        : []
    })
}

const ErrorBody = z.object({
  error: z.object({
    code: z.number(),
    is_transient: z.boolean().optional(),
  }),
})

/** Limites de uso da Meta: passam sozinhos depois de um tempo. */
const RATE_LIMITS = [4, 17, 32, 613]

/**
 * Responde a um comentário por direct. Devolve o código do erro quando a Meta
 * recusa de vez, e lança quando vale tentar de novo. Repetir não manda dois
 * directs, porque a Meta aceita um só por comentário.
 */
export async function sendPrivateReply(
  config: { accountId: string; accessToken: string },
  commentId: string,
  text: string,
) {
  const response = await fetch(`${API}/${config.accountId}/messages`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      recipient: { comment_id: commentId },
      message: { text },
    }),
    signal: AbortSignal.timeout(10_000),
  })
  if (response.ok) return null
  const body = ErrorBody.safeParse(await response.json().catch(() => null))
  const error = body.success ? body.data.error : null
  if (
    response.status >= 500 ||
    response.status === 429 ||
    error?.is_transient ||
    (error && RATE_LIMITS.includes(error.code))
  )
    throw new Error(`Instagram: HTTP ${response.status}, ${error?.code}`)
  return String(error?.code ?? `HTTP ${response.status}`)
}
