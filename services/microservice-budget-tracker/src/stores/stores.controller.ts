import { Controller, HttpCode, Post } from '@nestjs/common'
import { StoresService } from './stores.service.js'

@Controller('v1/stores')
export class StoresController {
  constructor(private readonly stores: StoresService) {}

  @Post('locate')
  @HttpCode(200)
  locate() {
    return this.stores.locatePending()
  }
}
