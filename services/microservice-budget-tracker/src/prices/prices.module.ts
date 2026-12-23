import { Module } from '@nestjs/common'
import { PricesController } from './prices.controller.js'
import { PricesService } from './prices.service.js'
import { SharingService } from './sharing.service.js'

@Module({
  controllers: [PricesController],
  providers: [PricesService, SharingService],
})
export class PricesModule {}
