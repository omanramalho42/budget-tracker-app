import { z } from 'zod'
import { cnpjSchema } from '../common/schemas.js'

const origin = z
  .object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
  })
  .nullable()
  .default(null)
const radiusKm = z.number().positive().max(200).default(15)
const product = z.string().trim().min(2).max(120)

export const searchSchema = z.object({
  query: product,
  origin,
  radiusKm,
  days: z.number().int().min(1).max(730).default(365),
})

export const basketSchema = z.object({
  items: z
    .array(
      z.object({
        name: product,
        quantity: z.number().positive().max(1000).default(1),
      }),
    )
    .min(1)
    .max(30),
  origin,
  radiusKm,
  days: z.number().int().min(1).max(365).default(90),
  kmPerLiter: z.number().min(2).max(60).default(10),
  fuel: z.enum(['gasolina', 'etanol', 'diesel']).default('gasolina'),
  // sem isto, usa a mediana dos postos próximos
  fuelPriceCents: z.number().int().min(100).max(2000).nullable().default(null),
})

export const observationsSchema = z.object({
  observations: z
    .array(
      z.object({
        id: z.string().min(1).max(64),
        cnpj: cnpjSchema,
        store: z.string().trim().min(1).max(250),
        product: z.string().trim().min(1).max(250),
        priceCents: z.number().int().positive().max(100_000_000),
        date: z.iso.date(),
      }),
    )
    .max(5000),
})

export type SearchInput = z.infer<typeof searchSchema>
export type BasketInput = z.infer<typeof basketSchema>
export type ObservationsInput = z.infer<typeof observationsSchema>
