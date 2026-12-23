import 'server-only'
import type { WhatsAppConfig } from '@/lib/twilio-whatsapp'

/** Baixa a mídia da mensagem. Null se for de outro tipo, vazia ou grande demais. */
export async function downloadMedia(
  config: WhatsAppConfig,
  messageSid: string,
  mediaSid: string,
  limits: { types: ReadonlySet<string>; maxBytes: number },
) {
  const url = `https://api.twilio.com/2010-04-01/Accounts/${config.accountSid}/Messages/${messageSid}/Media/${mediaSid}`
  const response = await fetch(url, {
    headers: {
      Authorization: `Basic ${Buffer.from(`${config.accountSid}:${config.authToken}`).toString('base64')}`,
    },
    signal: AbortSignal.timeout(15_000),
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
