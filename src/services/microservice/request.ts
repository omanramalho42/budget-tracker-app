import 'server-only'

// Acesso ao microservice-budget-tracker, que tem banco próprio. A chave abre os
// dados de todos os usuários: estes módulos só podem rodar no servidor.

export function microserviceEnabled() {
  return Boolean(
    process.env.MICROSERVICE_API_URL && process.env.MICROSERVICE_API_KEY,
  )
}

export class MicroserviceError extends Error {
  constructor(readonly status: number) {
    super(`Microsserviço respondeu ${status}`)
  }
}

/** Devolve null se a resposta for 404. Outra falha vira exceção. */
export async function request(
  path: string,
  {
    method = 'GET',
    body,
    timeoutMs = 8_000,
  }: { method?: string; body?: object; timeoutMs?: number } = {},
): Promise<{ status: number; data: unknown } | null> {
  if (!microserviceEnabled()) throw new Error('Microsserviço não configurado')
  const response = await fetch(
    `${process.env.MICROSERVICE_API_URL!.replace(/\/+$/, '')}/v1${path}`,
    {
      method,
      headers: {
        Authorization: `Bearer ${process.env.MICROSERVICE_API_KEY}`,
        ...(body && { 'Content-Type': 'application/json' }),
      },
      ...(body && { body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(timeoutMs),
      cache: 'no-store',
    },
  )
  if (!response.ok) {
    await response.body?.cancel()
    if (response.status === 404) return null
    throw new MicroserviceError(response.status)
  }
  return {
    status: response.status,
    data: response.status === 204 ? null : await response.json(),
  }
}
