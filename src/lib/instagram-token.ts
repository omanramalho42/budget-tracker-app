import 'server-only'
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from 'node:crypto'

import {
  instagramConfig,
  refreshToken,
  type InstagramAccount,
} from '@/lib/instagram-api'
import { prisma } from '@/lib/prisma'

const TOKEN_ID = 'default'

const sha256 = (text: string) => createHash('sha256').update(text)

export function seal(text: string, secret: string) {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', sha256(secret).digest(), iv)
  const body = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()])
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64')
}

/** null quando a chave mudou ou o texto foi alterado. */
export function unseal(sealed: string, secret: string) {
  const bytes = Buffer.from(sealed, 'base64')
  try {
    const decipher = createDecipheriv(
      'aes-256-gcm',
      sha256(secret).digest(),
      bytes.subarray(0, 12),
    )
    decipher.setAuthTag(bytes.subarray(12, 28))
    return (
      decipher.update(bytes.subarray(28), undefined, 'utf8') +
      decipher.final('utf8')
    )
  } catch {
    return null
  }
}

/** A conta com o token em uso: o renovado pelo app ou, sem ele, o da Vercel. */
export async function instagramAccount(): Promise<InstagramAccount | null> {
  const config = instagramConfig()
  if (!config) return null
  const { accountId, accessToken, appSecret } = config
  const saved = await prisma.instagramToken.findUnique({
    where: { id: TOKEN_ID },
  })
  const renewed =
    saved?.source === sha256(accessToken).digest('hex')
      ? unseal(saved.sealed, appSecret)
      : null
  return { accountId, accessToken: renewed ?? accessToken }
}

/** O token vale 60 dias e pode ser trocado depois das primeiras 24 horas. */
export async function renewInstagramToken() {
  const config = instagramConfig()
  const account = await instagramAccount()
  if (!config || !account) return
  const data = {
    source: sha256(config.accessToken).digest('hex'),
    sealed: seal(await refreshToken(account.accessToken), config.appSecret),
  }
  await prisma.instagramToken.upsert({
    where: { id: TOKEN_ID },
    create: { id: TOKEN_ID, ...data },
    update: data,
  })
}
