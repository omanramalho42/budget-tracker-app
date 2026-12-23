import 'server-only'
import { z } from 'zod'
import { request } from './request'

// O Budget não guarda empresas: só os gastos e o CNPJ de cada um.

const nullable = z.string().nullable()
const companySchema = z.object({
  cnpj: z.string(),
  name: nullable,
  legalName: nullable,
  cnae: nullable,
  activity: nullable,
  city: nullable,
  state: nullable,
  /** Situação na Receita, como ATIVA ou BAIXADA. */
  status: nullable,
  statusSince: nullable,
  /** Última consulta à fonte pública. */
  checkedAt: nullable,
})
const entrySchema = companySchema.extend({ name: z.string() })

export type CompanyData = z.infer<typeof companySchema>
export type CatalogCompany = z.infer<typeof entrySchema>

const catalogPath = (userId: string, cnpj?: string) =>
  `/users/${encodeURIComponent(userId)}/companies${cnpj ? `/${encodeURIComponent(cnpj)}` : ''}`

/** Dados públicos do CNPJ, ou null se ele não existir. */
export async function getCompany(cnpj: string, timeoutMs?: number) {
  const result = await request(`/companies/${encodeURIComponent(cnpj)}`, {
    timeoutMs,
  })
  return result && companySchema.parse(result.data)
}

export async function listCompanies(userId: string) {
  const result = await request(catalogPath(userId))
  return z.array(entrySchema).parse(result?.data ?? [])
}

export async function findCompany(
  userId: string,
  cnpj: string,
  timeoutMs?: number,
) {
  const result = await request(catalogPath(userId, cnpj), { timeoutMs })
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
