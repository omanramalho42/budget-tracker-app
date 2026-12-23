import { StandardSchemaValidationPipe } from '@nestjs/common'
import type { NestExpressApplication } from '@nestjs/platform-express'

/** Igual em produção e nos testes. */
export function configureApp(app: NestExpressApplication) {
  app.disable('x-powered-by')
  // dois anos de cupons em um envio só passam do padrão de 100 kB
  app.useBodyParser('json', { limit: '4mb' })
  // valida pelo esquema zod informado em @Body({ schema }) e @Param(..., { schema })
  app.useGlobalPipes(new StandardSchemaValidationPipe())
  app.enableShutdownHooks()
}
