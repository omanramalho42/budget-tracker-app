import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
} from '@nestjs/common'
import { userIdSchema } from '../common/schemas.js'
import {
  basketSchema,
  observationsSchema,
  searchSchema,
  type BasketInput,
  type ObservationsInput,
  type SearchInput,
} from './prices.schemas.js'
import { PricesService } from './prices.service.js'
import { SharingService } from './sharing.service.js'

@Controller('v1/users/:userId')
export class PricesController {
  constructor(
    private readonly sharing: SharingService,
    private readonly prices: PricesService,
  ) {}

  @Get('consent')
  consent(@Param('userId', { schema: userIdSchema }) userId: string) {
    return this.sharing.consent(userId)
  }

  @Put('consent')
  allow(@Param('userId', { schema: userIdSchema }) userId: string) {
    return this.sharing.allow(userId)
  }

  @Delete('consent')
  withdraw(@Param('userId', { schema: userIdSchema }) userId: string) {
    return this.sharing.withdraw(userId)
  }

  @Put('observations')
  replace(
    @Param('userId', { schema: userIdSchema }) userId: string,
    @Body({ schema: observationsSchema }) body: ObservationsInput,
  ) {
    return this.sharing.replace(userId, body)
  }

  // POST: a posição da pessoa vai no corpo, para não aparecer em logs de URL
  @Post('prices')
  @HttpCode(200)
  async search(
    @Param('userId', { schema: userIdSchema }) userId: string,
    @Body({ schema: searchSchema }) body: SearchInput,
  ) {
    await this.sharing.requireConsent(userId)
    return this.prices.search(userId, body)
  }

  @Post('basket')
  @HttpCode(200)
  async basket(
    @Param('userId', { schema: userIdSchema }) userId: string,
    @Body({ schema: basketSchema }) body: BasketInput,
  ) {
    await this.sharing.requireConsent(userId)
    return this.prices.plan(userId, body)
  }
}
