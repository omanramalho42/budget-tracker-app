import 'server-only'
import type { WhatsAppConfig } from '@/lib/twilio-whatsapp'

const authorization = (config: WhatsAppConfig) =>
  `Basic ${Buffer.from(`${config.accountSid}:${config.authToken}`).toString('base64')}`

/** Mídias da mensagem. Vazio se ela foi apagada ou não tem nenhuma. */
export async function listMedia(config: WhatsAppConfig, messageSid: string) {
  const response = await fetch(
    `https://api.twilio.com/2010-04-01/Accounts/${config.accountSid}/Messages/${messageSid}/Media.json`,
    {
      headers: { Authorization: authorization(config) },
      signal: AbortSignal.timeout(15_000),
      cache: 'no-store',
    },
  )
  if (response.status === 404) return []
  if (!response.ok) throw new Error('Falha ao listar a mídia do Twilio')
  const { media_list: media } = (await response.json()) as {
    media_list: { sid: string; content_type: string }[]
  }
  return media.map(({ sid, content_type: type }) => ({ sid, type }))
}

/** Baixa a mídia da mensagem. Null se for de outro tipo, vazia ou grande demais. */
export async function downloadMedia(
  config: WhatsAppConfig,
  messageSid: string,
  mediaSid: string,
  limits: { types: ReadonlySet<string>; maxBytes: number; timeout?: number },
) {
  const url = `https://api.twilio.com/2010-04-01/Accounts/${config.accountSid}/Messages/${messageSid}/Media/${mediaSid}`
  const response = await fetch(url, {
    headers: {
      Authorization: authorization(config),
    },
    signal: AbortSignal.timeout(limits.timeout ?? 15_000),
    cache: 'no-store',
  })
  if (!response.ok) throw new Error('Falha no download da mídia do Twilio')

  const type = response.headers.get('content-type')?.split(';')[0].trim()
  if (!response.body || !type || !limits.types.has(type)) {
    await response.body?.cancel()
    return null
  }

  const chunks: Uint8Array[] = []
  const reader = response.body.getReader()
  let size = 0
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > limits.maxBytes) {
        await reader.cancel()
        return null
      }
      chunks.push(value)
    }
  } finally {
    reader.releaseLock()
  }

  return size ? { type, bytes: Buffer.concat(chunks) } : null
}
