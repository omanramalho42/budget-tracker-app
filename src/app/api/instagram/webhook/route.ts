import { inngest } from '@/lib/inngest/client'
import { commentEvent } from '@/lib/inngest/instagram-replies'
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
  const verifyToken = process.env.INSTAGRAM_VERIFY_TOKEN
  if (
    !verifyToken ||
    query.get('hub.mode') !== 'subscribe' ||
    query.get('hub.verify_token') !== verifyToken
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
  if (comments.length) await inngest.send(comments.map(commentEvent))
  return new Response(null, { status: 200 })
}
