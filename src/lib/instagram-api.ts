import { createHmac, timingSafeEqual } from 'node:crypto'
import { z } from 'zod'

const API = 'https://graph.instagram.com/v26.0'

/** Sem as três variáveis, a integração fica fora do ar e nada é enviado. */
export function instagramConfig() {
  const {
    INSTAGRAM_ACCOUNT_ID: accountId,
    INSTAGRAM_ACCESS_TOKEN: accessToken,
    INSTAGRAM_APP_SECRET: appSecret,
  } = process.env
  return accountId && accessToken && appSecret
    ? { accountId, accessToken, appSecret }
    : null
}
export type InstagramAccount = { accountId: string; accessToken: string }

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
  media: z.object({ id: z.string() }).optional(),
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

/** A Meta recusou de vez: repetir não adianta. `code` aparece em /admin. */
export class InstagramRefusal extends Error {
  constructor(readonly code: string) {
    super(`Instagram: ${code}`)
  }
}

/** Lança InstagramRefusal quando a Meta recusa, e outro erro quando vale repetir. */
async function call<T extends z.ZodTypeAny>(
  { accessToken }: { accessToken: string },
  schema: T,
  path: string,
  { query, body }: { query?: Record<string, string>; body?: unknown } = {},
): Promise<z.output<T>> {
  const response = await fetch(
    `${API}/${path}${query ? `?${new URLSearchParams(query)}` : ''}`,
    {
      method: body ? 'POST' : 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      cache: 'no-store',
      signal: AbortSignal.timeout(20_000),
    },
  )
  const json: unknown = await response.json().catch(() => null)
  if (response.ok) return schema.parse(json)
  const parsed = ErrorBody.safeParse(json)
  const error = parsed.success ? parsed.data.error : null
  if (
    response.status >= 500 ||
    response.status === 429 ||
    error?.is_transient ||
    (error && RATE_LIMITS.includes(error.code))
  )
    throw new Error(`Instagram: HTTP ${response.status}, ${error?.code}`)
  throw new InstagramRefusal(String(error?.code ?? `HTTP ${response.status}`))
}

/** Devolve o código da recusa, ou null quando deu certo. */
const refusalOf = (request: Promise<unknown>) =>
  request.then(
    () => null,
    (error) => {
      if (error instanceof InstagramRefusal) return error.code
      throw error
    },
  )

/**
 * Responde a um comentário por direct. Devolve o código do erro quando a Meta
 * recusa de vez, e lança quando vale tentar de novo. Repetir não manda dois
 * directs, porque a Meta aceita um só por comentário.
 */
export const sendPrivateReply = (
  account: InstagramAccount,
  commentId: string,
  text: string,
) =>
  refusalOf(
    call(account, z.unknown(), `${account.accountId}/messages`, {
      body: { recipient: { comment_id: commentId }, message: { text } },
    }),
  )

/** Resposta pública, embaixo do comentário. */
export const replyInPublic = (
  account: InstagramAccount,
  commentId: string,
  message: string,
) =>
  refusalOf(
    call(account, z.unknown(), `${commentId}/replies`, { body: { message } }),
  )

const Id = z.object({ id: z.string().min(1) })

/** Primeiro passo de um Reel: a Meta baixa o vídeo do endereço e o prepara. */
export const createReel = async (
  account: InstagramAccount,
  video_url: string,
  caption: string,
) =>
  (
    await call(account, Id, `${account.accountId}/media`, {
      body: { media_type: 'REELS', video_url, caption, share_to_feed: true },
    })
  ).id

export const reelStatus = async (
  account: InstagramAccount,
  containerId: string,
) =>
  (
    await call(
      account,
      z.object({
        status_code: z.enum([
          'IN_PROGRESS',
          'FINISHED',
          'PUBLISHED',
          'ERROR',
          'EXPIRED',
        ]),
      }),
      containerId,
      { query: { fields: 'status_code' } },
    )
  ).status_code

export const publishReel = async (
  account: InstagramAccount,
  creation_id: string,
) =>
  (
    await call(account, Id, `${account.accountId}/media_publish`, {
      body: { creation_id },
    })
  ).id

const Media = z.object({
  id: z.string(),
  caption: z.string().default(''),
  permalink: z.string().optional(),
  timestamp: z.string(),
  media_type: z.string(),
  media_url: z.string().optional(),
  thumbnail_url: z.string().optional(),
  like_count: z.number().optional(),
  comments_count: z.number().optional(),
})
export type InstagramMedia = z.infer<typeof Media>

const Paging = z
  .object({ cursors: z.object({ after: z.string() }).optional() })
  .optional()

/** Os posts mais novos do perfil, inclusive os feitos fora do app. */
export async function listMedia(account: InstagramAccount, limit: number) {
  const found: InstagramMedia[] = []
  let after: string | undefined
  // a Meta pode mandar menos do que o pedido mesmo tendo mais
  do {
    const { data, paging } = await call(
      account,
      z.object({ data: z.array(Media), paging: Paging }),
      `${account.accountId}/media`,
      {
        query: {
          fields: Object.keys(Media.shape).join(),
          limit: String(limit - found.length),
          ...(after ? { after } : {}),
        },
      },
    )
    found.push(...data)
    after = data.length ? paging?.cursors?.after : undefined
  } while (after && found.length < limit)
  return found
}

const METRICS = ['views', 'reach', 'saved', 'shares'] as const
export type InstagramInsights = Partial<
  Record<(typeof METRICS)[number], number>
>

/** Números de um post. A Meta recusa os de posts antigos: ficam vazios. */
export async function mediaInsights(
  account: InstagramAccount,
  mediaId: string,
): Promise<InstagramInsights> {
  const Insights = z.object({
    data: z.array(
      z.object({
        name: z.string(),
        values: z.array(z.object({ value: z.number() })),
      }),
    ),
  })
  try {
    const { data } = await call(account, Insights, `${mediaId}/insights`, {
      query: { metric: METRICS.join() },
    })
    return Object.fromEntries(
      METRICS.map((name) => [
        name,
        data.find((metric) => metric.name === name)?.values[0]?.value,
      ]),
    )
  } catch (error) {
    // token vencido vale para todos os posts, e não só para este
    if (error instanceof InstagramRefusal && error.code !== '190') return {}
    throw error
  }
}

/**
 * Até 1000 comentários por post a cada busca. Os já respondidos não voltam para
 * a fila, então só faltaria algum se chegassem mais que isso entre duas buscas.
 */
const COMMENT_PAGES = 20

/** Comentários de um post feitos depois de `since`, do mais novo ao mais antigo. */
export async function listComments(
  account: InstagramAccount,
  mediaId: string,
  since: Date,
): Promise<InstagramComment[]> {
  const Page = z.object({
    data: z.array(z.object({ timestamp: z.string() }).passthrough()),
    paging: Paging,
  })
  const found: InstagramComment[] = []
  let after: string | undefined
  for (let page = 0; page < COMMENT_PAGES; page++) {
    const { data, paging } = await call(account, Page, `${mediaId}/comments`, {
      query: {
        fields: 'id,text,timestamp,from',
        limit: '50',
        ...(after ? { after } : {}),
      },
    })
    const recent = data.filter(({ timestamp }) => new Date(timestamp) >= since)
    for (const item of recent) {
      const comment = Comment.safeParse({ ...item, media: { id: mediaId } })
      if (comment.success && comment.data.from.id !== account.accountId)
        found.push(comment.data)
    }
    after = paging?.cursors?.after
    if (!after || recent.length < data.length) break
  }
  return found
}

/** Troca um token ainda válido por outro, que vale mais 60 dias. */
export async function refreshToken(accessToken: string) {
  const response = await fetch(
    `https://graph.instagram.com/refresh_access_token?${new URLSearchParams({
      grant_type: 'ig_refresh_token',
      access_token: accessToken,
    })}`,
    { cache: 'no-store', signal: AbortSignal.timeout(10_000) },
  )
  // sem o endereço no erro, que leva o token
  if (!response.ok) throw new Error(`Instagram: HTTP ${response.status}`)
  return z
    .object({ access_token: z.string().min(1) })
    .parse(await response.json()).access_token
}
