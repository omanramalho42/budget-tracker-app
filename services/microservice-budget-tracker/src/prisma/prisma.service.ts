import { Injectable, type OnModuleDestroy } from '@nestjs/common'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '../generated/prisma/client.js'

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  constructor() {
    const connectionString = process.env.DATABASE_URL
    if (!connectionString) throw new Error('DATABASE_URL não configurada')
    // poucas conexões por instância: na Vercel podem existir várias
    super({ adapter: new PrismaPg({ connectionString, max: 5 }) })
  }

  async onModuleDestroy() {
    await this.$disconnect()
  }
}
