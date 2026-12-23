import { Module } from '@nestjs/common'
import { BrasilApiService } from './brasilapi.service.js'
import { CompaniesController } from './companies.controller.js'
import { CompaniesService } from './companies.service.js'

@Module({
  controllers: [CompaniesController],
  providers: [CompaniesService, BrasilApiService],
  exports: [CompaniesService],
})
export class CompaniesModule {}
