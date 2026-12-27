import 'server-only'

import { z } from 'zod'

export const MALVO_PAGE = '/open-finance'
const CALLBACK_PATH = '/api/malvo/callback'
const API = 'https://api.malvo.io'

export function malvoConfig() {
  const clientId = process.env.MALVO_CLIENT_ID?.trim()
  const clientSecret = process.env.MALVO_CLIENT_SECRET?.trim()
  const callback = z.string().url().safeParse(process.env.MALVO_CALLBACK_URL)
  if (!clientId || !clientSecret || !callback.success) return null
  const url = new URL(callback.data)
  if (
    url.protocol !== 'https:' ||
    url.pathname !== CALLBACK_PATH ||
    url.search ||
    url.hash ||
    url.username ||
    url.password
  )
    return null
  return { clientId, clientSecret, callbackUrl: url.href }
}

export class MalvoError extends Error {
  constructor(
    readonly status: number,
    readonly requestId: string | null,
  ) {
    super('Falha na solicitação à Malvo')
  }
}

async function request(path: string, init?: RequestInit) {
  const response = await fetch(API + path, {
    ...init,
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(10_000),
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  })
  if (!response.ok)
    throw new MalvoError(response.status, response.headers.get('x-request-id'))
  return response
}

export async function malvoClient() {
  const config = malvoConfig()
  if (!config) throw new Error('Malvo indisponível')
  const auth = await request('/auth', {
    method: 'POST',
    body: JSON.stringify({
      clientId: config.clientId,
      clientSecret: config.clientSecret,
    }),
  })
  const { apiKey } = z
    .object({ apiKey: z.string().min(1) })
    .parse(await auth.json())
  const call = (path: string, init?: Omit<RequestInit, 'headers'>) =>
    request(path, { ...init, headers: { 'X-API-KEY': apiKey } })

  return {
    async connect(userId: string) {
      const response = await call('/connect_token', {
        method: 'POST',
        body: JSON.stringify({
          options: {
            clientUserId: userId,
            oauthRedirectUri: config.callbackUrl,
            avoidDuplicates: true,
            products: ['ACCOUNTS', 'TRANSACTIONS'],
          },
        }),
      })
      const { accessToken } = z
        .object({ accessToken: z.string().min(1) })
        .parse(await response.json())
      const widget = new URL('https://malvo.io/connect')
      widget.searchParams.set('token', accessToken)
      if (process.env.MALVO_SANDBOX === 'true')
        widget.searchParams.set('includeSandbox', 'true')
      return widget.href
    },
    async item(itemId: string) {
      const response = await call('/items/' + encodeURIComponent(itemId))
      return itemSchema.parse(await response.json())
    },
    async accounts(itemId: string) {
      const query = new URLSearchParams({ itemId, type: 'BANK' })
      const response = await call('/accounts?' + query)
      const { results } = z
        .object({ results: z.array(accountSchema) })
        .parse(await response.json())
      return results.filter(
        (account) =>
          account.itemId === itemId &&
          account.type === 'BANK' &&
          ['CHECKING_ACCOUNT', 'SAVINGS_ACCOUNT'].includes(account.subtype),
      )
    },
    async recentTransactions(
      accountId: string,
      currency: string,
      ids?: string[],
    ) {
      const query = new URLSearchParams({ accountId })
      if (ids?.length) query.set('ids', ids.join(','))
      const response = await call('/v2/transactions?' + query)
      const { results } = z
        .object({ results: z.array(transactionSchema) })
        .parse(await response.json())
      return results
        .filter(
          (row) =>
            row.accountId === accountId &&
            row.currencyCode === currency &&
            row.status === 'POSTED' &&
            row.amount !== 0 &&
            (row.type === 'DEBIT' || row.type === 'CREDIT'),
        )
        .slice(0, 30)
    },
    async disconnect(itemId: string) {
      try {
        await call('/items/' + encodeURIComponent(itemId), { method: 'DELETE' })
      } catch (error) {
        if (!(error instanceof MalvoError && error.status === 404)) throw error
      }
    },
  }
}

const itemSchema = z.object({
  id: z.string().uuid(),
  clientUserId: z.string().nullish(),
  status: z.string(),
  executionStatus: z.string().nullish(),
  connector: z.object({ name: z.string() }).nullish(),
})

const accountSchema = z.object({
  id: z.string().uuid(),
  itemId: z.string().uuid(),
  type: z.string(),
  subtype: z.string(),
  name: z.string(),
  currencyCode: z.string().regex(/^[A-Z]{3}$/),
})

const transactionSchema = z.object({
  id: z.string().uuid(),
  accountId: z.string().uuid(),
  description: z.string().trim().min(1),
  currencyCode: z.string(),
  date: z.string().datetime({ offset: true }),
  amount: z.number().finite(),
  type: z.string(),
  status: z.string(),
})

type Item = z.infer<typeof itemSchema>

export function malvoItemReady(item: Item) {
  return (
    item.status === 'UPDATED' &&
    (item.executionStatus === 'SUCCESS' ||
      item.executionStatus === 'PARTIAL_SUCCESS')
  )
}

export function logMalvoError(error: unknown) {
  console.error(
    'Falha na integração com a Malvo.',
    error instanceof MalvoError
      ? { status: error.status, requestId: error.requestId }
      : { name: error instanceof Error ? error.name : 'unknown' },
  )
}
