import {
  Injectable,
  SetMetadata,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import type { Request } from 'express'
import { createHash, timingSafeEqual } from 'node:crypto'

const PUBLIC = 'public'

/** Rota aberta, sem chave. */
export const Public = () => SetMetadata(PUBLIC, true)

const digest = (value: string) => createHash('sha256').update(value).digest()

/** Vale para todas as rotas. Sem uma chave configurada, o serviço nem inicia. */
@Injectable()
export class ApiKeyGuard implements CanActivate {
  private readonly expected: Buffer

  constructor(private readonly reflector: Reflector) {
    const key = process.env.API_KEY
    if (!key || key.length < 24)
      throw new Error('API_KEY ausente ou com menos de 24 caracteres')
    this.expected = digest(`Bearer ${key}`)
  }

  canActivate(context: ExecutionContext) {
    if (this.reflector.get<boolean>(PUBLIC, context.getHandler())) return true
    const { headers } = context.switchToHttp().getRequest<Request>()
    if (!timingSafeEqual(digest(headers.authorization ?? ''), this.expected))
      throw new UnauthorizedException()
    return true
  }
}
