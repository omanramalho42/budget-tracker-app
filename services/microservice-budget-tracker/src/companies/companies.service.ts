import {
  BadGatewayException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { isoDay } from '../common/schemas.js'
import type { CatalogEntry, Company } from '../generated/prisma/client.js'
import { PrismaService } from '../prisma/prisma.service.js'
import { BrasilApiService } from './brasilapi.service.js'

// depois disso, a próxima consulta confere de novo se a empresa segue ativa
const FRESH_MS = 7 * 24 * 60 * 60 * 1000

/** O que sai da API. O endereço completo fica só no banco. */
const present = (company: Company) => ({
  cnpj: company.cnpj,
  name: company.name,
  legalName: company.legalName,
  cnae: company.cnae,
  activity: company.activity,
  city: company.city,
  state: company.state,
  status: company.status,
  statusSince: company.statusSince && isoDay(company.statusSince),
  checkedAt: company.checkedAt,
})

const presentEntry = (entry: CatalogEntry, company?: Company | null) => ({
  ...(company
    ? present(company)
    : {
        cnpj: entry.cnpj,
        legalName: null,
        cnae: null,
        activity: null,
        city: null,
        state: null,
        status: null,
        statusSince: null,
        checkedAt: null,
      }),
  name: entry.name,
})

@Injectable()
export class CompaniesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly brasilApi: BrasilApiService,
  ) {}

  /** Do banco, se for recente. Senão consulta a BrasilAPI e guarda. */
  async lookup(cnpj: string): Promise<Company | 'not_found' | 'unavailable'> {
    const saved = await this.prisma.company.findUnique({ where: { cnpj } })
    if (saved && Date.now() - saved.checkedAt.getTime() < FRESH_MS) return saved
    const found = await this.brasilApi.fetchCompany(cnpj)
    // dado antigo é melhor que nenhum: checkedAt mostra a idade dele
    if (typeof found === 'string') return saved ?? found
    const moved =
      saved && (saved.street !== found.street || saved.number !== found.number)
    return this.prisma.company.upsert({
      where: { cnpj },
      create: { cnpj, ...found },
      update: {
        ...found,
        checkedAt: new Date(),
        // mudou de endereço: localiza de novo
        ...(moved && { geocodedAt: null }),
      },
    })
  }

  async get(cnpj: string) {
    const company = await this.lookup(cnpj)
    if (typeof company === 'string') throw this.failure(company)
    return present(company)
  }

  async listCatalog(userId: string) {
    const entries = await this.prisma.catalogEntry.findMany({
      where: { userId },
    })
    const companies = await this.prisma.company.findMany({
      where: { cnpj: { in: entries.map((entry) => entry.cnpj) } },
    })
    const byCnpj = new Map(companies.map((company) => [company.cnpj, company]))
    return entries
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
      .map((entry) => presentEntry(entry, byCnpj.get(entry.cnpj)))
  }

  async findInCatalog(userId: string, cnpj: string) {
    const [entry, company] = await Promise.all([
      this.prisma.catalogEntry.findUnique({
        where: { userId_cnpj: { userId, cnpj } },
      }),
      this.prisma.company.findUnique({ where: { cnpj } }),
    ])
    return entry && presentEntry(entry, company)
  }

  /** Não troca o nome de quem já está no catálogo. */
  async addToCatalog(userId: string, cnpj: string, givenName?: string) {
    const saved = await this.findInCatalog(userId, cnpj)
    if (saved) return { created: false, entry: saved }
    const company = await this.lookup(cnpj)
    const known = typeof company === 'string' ? null : company
    const name = givenName ?? (known?.name || known?.legalName)
    if (!name) throw this.failure(company as 'not_found' | 'unavailable')
    const { count } = await this.prisma.catalogEntry.createMany({
      data: [{ userId, cnpj, name }],
      skipDuplicates: true,
    })
    const entry = await this.findInCatalog(userId, cnpj)
    if (!entry) throw new NotFoundException()
    return { created: count === 1, entry }
  }

  async removeFromCatalog(userId: string, cnpj: string) {
    await this.prisma.catalogEntry.deleteMany({ where: { userId, cnpj } })
  }

  private failure(reason: 'not_found' | 'unavailable') {
    return reason === 'not_found'
      ? new NotFoundException('CNPJ não encontrado')
      : new BadGatewayException('A BrasilAPI não respondeu')
  }
}
