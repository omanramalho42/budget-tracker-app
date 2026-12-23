import { Injectable, Logger } from '@nestjs/common'
import { z } from 'zod'

const text = z
  .string()
  .trim()
  .max(250)
  .nullish()
  .transform((value) => value || null)
  .catch(null)

// A resposta também traz sócios e contatos. Só o que está aqui é aproveitado.
const responseSchema = z.object({
  razao_social: z.string().trim().min(1).max(250),
  nome_fantasia: text,
  cnae_fiscal: z.coerce.number().int().positive().nullish().catch(null),
  cnae_fiscal_descricao: text,
  descricao_situacao_cadastral: text,
  data_situacao_cadastral: z.iso.date().nullish().catch(null),
  descricao_tipo_de_logradouro: text,
  logradouro: text,
  numero: text,
  bairro: text,
  cep: text,
  municipio: text,
  uf: text,
})

/** Dados públicos da empresa na BrasilAPI (gratuita, sem chave). */
@Injectable()
export class BrasilApiService {
  private readonly logger = new Logger(BrasilApiService.name)

  async fetchCompany(cnpj: string) {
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
        },
      )
      if (!response.ok) {
        await response.body?.cancel()
        if (response.status === 404) return 'not_found' as const
        this.logger.warn(`Consulta de CNPJ recusada: ${response.status}`)
        return 'unavailable' as const
      }
      const data = responseSchema.parse(await response.json())
      return {
        name: data.nome_fantasia,
        legalName: data.razao_social,
        // vem como número, sem o zero à esquerda
        cnae: data.cnae_fiscal
          ? String(data.cnae_fiscal).padStart(7, '0')
          : null,
        activity: data.cnae_fiscal_descricao,
        status: data.descricao_situacao_cadastral?.toUpperCase() ?? null,
        statusSince: data.data_situacao_cadastral
          ? new Date(data.data_situacao_cadastral)
          : null,
        street:
          [data.descricao_tipo_de_logradouro, data.logradouro]
            .filter(Boolean)
            .join(' ') || null,
        // "SN" e "S/N" não ajudam a localizar
        number: /\d/.test(data.numero ?? '') ? data.numero : null,
        district: data.bairro,
        postalCode: data.cep,
        city: data.municipio,
        state: data.uf,
      }
    } catch (error) {
      this.logger.warn(
        `Falha na consulta de CNPJ: ${error instanceof Error ? error.name : 'erro'}`,
      )
      return 'unavailable' as const
    }
  }
}
