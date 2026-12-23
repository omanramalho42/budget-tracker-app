import { z } from 'zod'
import { isValidCnpj } from './cnpj.js'

export const cnpjSchema = z.string().refine(isValidCnpj, 'CNPJ inválido')
/** Identificador interno do Budget. */
export const userIdSchema = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/)

/** Data sem hora → "2026-12-01". */
export const isoDay = (date: Date) => date.toISOString().slice(0, 10)
