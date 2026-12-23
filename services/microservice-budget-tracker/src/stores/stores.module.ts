import { Module } from '@nestjs/common'
import { CompaniesModule } from '../companies/companies.module.js'
import { GeocoderService } from './geocoder.service.js'
import { StoresController } from './stores.controller.js'
import { StoresService } from './stores.service.js'

@Module({
  imports: [CompaniesModule],
  controllers: [StoresController],
  providers: [StoresService, GeocoderService],
})
export class StoresModule {}
