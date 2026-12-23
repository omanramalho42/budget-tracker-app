import 'server-only'
import { z } from 'zod'
import { isValidCnpj } from './cnpj'

export type CompanyData = {
  cnpj: string
  name: string | null
  legalName: string
  cnae: string | null
  activity: string | null
  city: string | null
  state: string | null
}

const text = z
  .string()
  .trim()
  .max(250)
  .transform((value) => value || null)
  .nullish()
  .catch(null)

// A resposta também traz sócios e contatos. Só o que está aqui é aproveitado.
const responseSchema = z.object({
  razao_social: z.string().trim().min(1).max(250),
  nome_fantasia: text,
  cnae_fiscal: z.coerce.number().int().positive().nullish().catch(null),
  cnae_fiscal_descricao: text,
  municipio: text,
  uf: text,
})

/**
 * Dados públicos da empresa na BrasilAPI (gratuita, sem chave). Devolve null
 * se o CNPJ não existir ou o serviço falhar: a consulta só enriquece o
 * lançamento e nunca pode impedi-lo.
 */
export async function lookupCompany(cnpj: string): Promise<CompanyData | null> {
  if (!isValidCnpj(cnpj)) return null
  try {
    const response = await fetch(
      `https://brasilapi.com.br/api/cnpj/v1/${cnpj}`,
      {
        // sem se identificar, o fetch do Node é recusado com 403
        headers: {
          'User-Agent': 'cnpj-lookup/1.0',
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(6_000),
        cache: 'no-store',
      },
    )
    if (!response.ok) {
      await response.body?.cancel()
      console.warn('Consulta de CNPJ sem resultado', {
        status: response.status,
      })
      return null
    }
    const data = responseSchema.parse(await response.json())
    return {
      cnpj,
      name: data.nome_fantasia ?? null,
      legalName: data.razao_social,
      // vem como número, sem o zero à esquerda
      cnae: data.cnae_fiscal ? String(data.cnae_fiscal).padStart(7, '0') : null,
      activity: data.cnae_fiscal_descricao ?? null,
      city: data.municipio ?? null,
      state: data.uf ?? null,
    }
  } catch (error) {
    console.warn('Falha na consulta de CNPJ', {
      name: error instanceof Error ? error.name : 'unknown',
    })
    return null
  }
}
