import { ForbiddenException, Injectable } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service.js'
import type { ObservationsInput } from './prices.schemas.js'
import { parseProduct } from './products.js'

/** Autorização e envio dos preços de cada pessoa. */
@Injectable()
export class SharingService {
  constructor(private readonly prisma: PrismaService) {}

  async consent(userId: string) {
    const contributor = await this.prisma.contributor.findUnique({
      where: { userId },
    })
    return {
      enabled: contributor !== null,
      syncedAt: contributor?.syncedAt ?? null,
    }
  }

  async allow(userId: string) {
    await this.prisma.contributor.createMany({
      data: [{ userId }],
      skipDuplicates: true,
    })
    return this.consent(userId)
  }

  /** Apaga também todos os preços que a pessoa compartilhou. */
  async withdraw(userId: string) {
    await this.prisma.contributor.deleteMany({ where: { userId } })
    return this.consent(userId)
  }

  /** Só quem compartilha os seus preços pode consultar os dos outros. */
  async requireConsent(userId: string) {
    if (!(await this.consent(userId)).enabled) throw this.denied()
  }

  /**
   * Troca todos os preços da pessoa pelos recebidos. Assim, compras editadas
   * ou apagadas no Budget somem daqui também.
   */
  async replace(userId: string, { observations }: ObservationsInput) {
    const data = observations.flatMap((item) => {
      const parsed = parseProduct(item.product)
      if (!parsed.key.trim()) return []
      return [
        {
          userId,
          sourceId: item.id,
          cnpj: item.cnpj,
          storeName: item.store,
          product: item.product,
          ...parsed,
          priceCents: item.priceCents,
          observedOn: new Date(item.date),
        },
      ]
    })
    return this.prisma.$transaction(
      async (tx) => {
        // trava a linha: uma saída no meio do envio não deixa preços para trás
        const { count } = await tx.contributor.updateMany({
          where: { userId },
          data: { syncedAt: new Date() },
        })
        if (!count) throw this.denied()
        await tx.observation.deleteMany({ where: { userId } })
        const saved = await tx.observation.createMany({
          data,
          skipDuplicates: true,
        })
        return { saved: saved.count }
      },
      { timeout: 15_000 },
    )
  }

  private denied() {
    return new ForbiddenException('A pessoa não autorizou compartilhar preços')
  }
}
