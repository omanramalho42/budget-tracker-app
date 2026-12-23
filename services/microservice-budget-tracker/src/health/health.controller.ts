import { Controller, Get } from '@nestjs/common'
import { Public } from '../auth/api-key.guard.js'
import { PrismaService } from '../prisma/prisma.service.js'

@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get()
  async check() {
    await this.prisma.$queryRaw`select 1`
    return { status: 'ok' }
  }
}
