import { Module } from '@nestjs/common'
import { APP_GUARD } from '@nestjs/core'
import { ApiKeyGuard } from './auth/api-key.guard.js'
import { CompaniesModule } from './companies/companies.module.js'
import { HealthController } from './health/health.controller.js'
import { PricesModule } from './prices/prices.module.js'
import { PrismaModule } from './prisma/prisma.module.js'
import { StoresModule } from './stores/stores.module.js'

@Module({
  imports: [PrismaModule, CompaniesModule, PricesModule, StoresModule],
  controllers: [HealthController],
  providers: [{ provide: APP_GUARD, useClass: ApiKeyGuard }],
})
export class AppModule {}
