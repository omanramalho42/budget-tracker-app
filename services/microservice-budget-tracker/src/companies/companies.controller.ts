import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  Put,
  Res,
} from '@nestjs/common'
import type { Response } from 'express'
import { z } from 'zod'
import { cnpjSchema, userIdSchema } from '../common/schemas.js'
import { CompaniesService } from './companies.service.js'

const addSchema = z.object({
  name: z.string().trim().min(1).max(250).optional(),
})

@Controller('v1')
export class CompaniesController {
  constructor(private readonly companies: CompaniesService) {}

  @Get('companies/:cnpj')
  get(@Param('cnpj', { schema: cnpjSchema }) cnpj: string) {
    return this.companies.get(cnpj)
  }

  @Get('users/:userId/companies')
  list(@Param('userId', { schema: userIdSchema }) userId: string) {
    return this.companies.listCatalog(userId)
  }

  @Get('users/:userId/companies/:cnpj')
  async find(
    @Param('userId', { schema: userIdSchema }) userId: string,
    @Param('cnpj', { schema: cnpjSchema }) cnpj: string,
  ) {
    const entry = await this.companies.findInCatalog(userId, cnpj)
    if (!entry) throw new NotFoundException('Empresa fora do catálogo')
    return entry
  }

  @Put('users/:userId/companies/:cnpj')
  async add(
    @Param('userId', { schema: userIdSchema }) userId: string,
    @Param('cnpj', { schema: cnpjSchema }) cnpj: string,
    @Body({ schema: addSchema }) body: z.infer<typeof addSchema>,
    @Res({ passthrough: true }) response: Response,
  ) {
    const { created, entry } = await this.companies.addToCatalog(
      userId,
      cnpj,
      body.name,
    )
    response.status(created ? 201 : 200)
    return entry
  }

  @Delete('users/:userId/companies/:cnpj')
  @HttpCode(204)
  async remove(
    @Param('userId', { schema: userIdSchema }) userId: string,
    @Param('cnpj', { schema: cnpjSchema }) cnpj: string,
  ) {
    await this.companies.removeFromCatalog(userId, cnpj)
  }
}
