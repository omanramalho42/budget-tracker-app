import 'server-only'
import { z } from 'zod'

// Cliente do microsserviço de empresas (services/empresas), que tem banco
// próprio. O Budget não guarda empresas: só os gastos e o CNPJ de cada um.

const nullable = z.string().nullable()
const companySchema = z.object({
  cnpj: z.string(),
  name: nullable,
  legalName: nullable,
  cnae: nullable,
  activity: nullable,
  city: nullable,
  state: nullable,
  /** Situação na Receita (ATIVA, BAIXADA...). Ausente em versões antigas. */
  status: nullable.optional(),
  statusSince: nullable.optional(),
  checkedAt: nullable.optional(),
})
const entrySchema = companySchema.extend({ name: z.string() })

export type CompanyData = z.infer<typeof companySchema>
export type CatalogCompany = z.infer<typeof entrySchema>

export function companiesEnabled() {
  return Boolean(process.env.COMPANIES_API_URL && process.env.COMPANIES_API_KEY)
}

/** Devolve null se a resposta for 404. Outra falha vira exceção. */
async function request(path: string, init: { method?: string; body?: object }) {
  if (!companiesEnabled())
    throw new Error('Serviço de empresas não configurado')
  const response = await fetch(
    `${process.env.COMPANIES_API_URL!.replace(/\/+$/, '')}/v1${path}`,
    {
      method: init.method ?? 'GET',
      headers: {
        Authorization: `Bearer ${process.env.COMPANIES_API_KEY}`,
        ...(init.body && { 'Content-Type': 'application/json' }),
      },
      ...(init.body && { body: JSON.stringify(init.body) }),
      signal: AbortSignal.timeout(8_000),
      cache: 'no-store',
    },
  )
  if (!response.ok) {
    await response.body?.cancel()
    if (response.status === 404) return null
    throw new Error(`Serviço de empresas respondeu ${response.status}`)
  }
  return {
    status: response.status,
    data: response.status === 204 ? null : await response.json(),
  }
}

const catalogPath = (userId: string, cnpj?: string) =>
  `/users/${encodeURIComponent(userId)}/companies${cnpj ? `/${encodeURIComponent(cnpj)}` : ''}`

/** Dados públicos do CNPJ, ou null se ele não existir. */
export async function getCompany(cnpj: string) {
  const result = await request(`/companies/${encodeURIComponent(cnpj)}`, {})
  return result && companySchema.parse(result.data)
}

export async function listCompanies(userId: string) {
  const result = await request(catalogPath(userId), {})
  return z.array(entrySchema).parse(result?.data ?? [])
}

export async function findCompany(userId: string, cnpj: string) {
  const result = await request(catalogPath(userId, cnpj), {})
  return result && entrySchema.parse(result.data)
}

/** Sem `name`, usa o nome público. Devolve null se o CNPJ não existir. */
export async function addCompany(userId: string, cnpj: string, name?: string) {
  const result = await request(catalogPath(userId, cnpj), {
    method: 'PUT',
    body: { name },
  })
  return (
    result && {
      company: entrySchema.parse(result.data),
      created: result.status === 201,
    }
  )
}

export async function removeCompany(userId: string, cnpj: string) {
  await request(catalogPath(userId, cnpj), { method: 'DELETE' })
}
