import { Injectable, Logger } from '@nestjs/common'
import { setTimeout as sleep } from 'node:timers/promises'
import { CompaniesService } from '../companies/companies.service.js'
import { PrismaService } from '../prisma/prisma.service.js'
import { GEOCODER_PAUSE_MS, GeocoderService } from './geocoder.service.js'

const LEASE = 'geocode'
const LEASE_MS = 25_000
const BUDGET_MS = 8_000
const BATCH = 10

@Injectable()
export class StoresService {
  private readonly logger = new Logger(StoresService.name)

  constructor(
    private readonly prisma: PrismaService,
    private readonly companies: CompaniesService,
    private readonly geocoder: GeocoderService,
  ) {}

  /**
   * Busca endereço e posição de lojas novas, uma por vez. O empréstimo garante
   * uma só instância, para respeitar 1 consulta por segundo no Nominatim.
   */
  async locatePending() {
    const deadline = Date.now() + BUDGET_MS
    if (await this.acquire()) {
      try {
        const pending = await this.pending()
        // sorteia para uma loja com problema não travar a fila
        const batch = pending.sort(() => Math.random() - 0.5).slice(0, BATCH)
        for (const cnpj of batch) {
          if (Date.now() > deadline) break
          const company = await this.companies.lookup(cnpj)
          if (typeof company === 'string') continue
          try {
            const point = await this.geocoder.locate(company)
            await this.prisma.company.update({
              where: { cnpj },
              data: {
                lat: point?.lat ?? null,
                lng: point?.lng ?? null,
                geocodedAt: new Date(),
              },
            })
          } catch (error) {
            this.logger.warn(
              error instanceof Error
                ? error.message
                : 'Falha ao localizar loja',
            )
            break
          } finally {
            await sleep(GEOCODER_PAUSE_MS)
          }
        }
      } finally {
        await this.prisma.lease.update({
          where: { name: LEASE },
          data: { until: new Date() },
        })
      }
    }
    return { remaining: (await this.pending()).length }
  }

  private async acquire() {
    const until = new Date(Date.now() + LEASE_MS)
    const { count: created } = await this.prisma.lease.createMany({
      data: [{ name: LEASE, until }],
      skipDuplicates: true,
    })
    if (created) return true
    const { count } = await this.prisma.lease.updateMany({
      where: { name: LEASE, until: { lte: new Date() } },
      data: { until },
    })
    return count === 1
  }

  private async pending() {
    const [stores, located] = await Promise.all([
      this.prisma.observation.groupBy({ by: ['cnpj'] }),
      this.prisma.company.findMany({
        where: { geocodedAt: { not: null } },
        select: { cnpj: true },
      }),
    ])
    const done = new Set(located.map(({ cnpj }) => cnpj))
    return stores.map(({ cnpj }) => cnpj).filter((cnpj) => !done.has(cnpj))
  }
}
