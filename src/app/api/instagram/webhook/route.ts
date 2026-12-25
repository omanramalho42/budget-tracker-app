import { inngest } from '@/lib/inngest/client'
import { INSTAGRAM_COMMENT_EVENT } from '@/lib/inngest/instagram-replies'
import {
  instagramConfig,
  readComments,
  validSignature,
} from '@/lib/instagram-api'
import { getInstagramSettings } from '@/lib/instagram-replies'
import { findKeyword } from '@/lib/instagram-text'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** A Meta confere o endereço uma vez, quando ele é cadastrado no app dela. */
export async function GET(request: Request) {
  const query = new URL(request.url).searchParams
  const config = instagramConfig()
  if (
    !config ||
    query.get('hub.mode') !== 'subscribe' ||
    query.get('hub.verify_token') !== config.verifyToken
  )
    return new Response(null, { status: 403 })
  return new Response(query.get('hub.challenge'), {
    headers: { 'Content-Type': 'text/plain' },
  })
}

/** Cada comentário nos posts chega aqui. Só os que valem um direct seguem. */
export async function POST(request: Request) {
  const config = instagramConfig()
  if (!config) return new Response(null, { status: 503 })
  // a assinatura é do corpo exato, antes de qualquer leitura do JSON
  const body = await request.text()
  if (
    !validSignature(
      body,
      request.headers.get('x-hub-signature-256'),
      config.appSecret,
    )
  )
    return new Response(null, { status: 403 })
  const { enabled, keywords } = await getInstagramSettings()
  const comments = enabled
    ? readComments(JSON.parse(body), config.accountId).filter(({ text }) =>
        findKeyword(text, keywords),
      )
    : []
  if (comments.length)
    await inngest.send(
      comments.map((comment) => ({
        // a Meta repete avisos: o mesmo comentário não entra duas vezes na fila
        id: `instagram-comment-${comment.id}`,
        name: INSTAGRAM_COMMENT_EVENT,
        data: comment,
      })),
    )
  return new Response(null, { status: 200 })
}
