import { z } from 'zod'
import { itemDetailSchema, itemKindSchema } from '@/lib/item-kinds'

// Item opcional que compõe uma nota/cupom fiscal (ex.: itens do supermercado)
export const TransactionItemSchema = z.object({
  name: z.string().min(1),
  quantity: z.coerce.number().positive().default(1),
  unitPrice: z.coerce.number().min(0),
  totalPrice: z.coerce.number().min(0),
  kind: itemKindSchema.optional(),
  detail: itemDetailSchema.optional(),
})

export type TransactionItemSchemaType = z.infer<typeof TransactionItemSchema>

export const CreateTransactionSchema = z.object({
  amount: z.coerce.number().positive().multipleOf(0.01),
  description: z.string().optional(),
  date: z.coerce.date(),

  category: z.string().trim().optional(),
  merchant: z.string().trim().max(180).optional(),
  cnpj: z
    .string()
    .transform((value) => value.replace(/[.\s/-]/g, '').toUpperCase())
    .refine(
      (value) => !value || /^[A-Z0-9]{12}\d{2}$/.test(value),
      'Confira o CNPJ do estabelecimento',
    )
    .optional(),
  type: z.union([z.literal('income'), z.literal('expanse')]),

  isRecurring: z.boolean().default(false).optional(),
  recurrenceInterval: z
    .enum(['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'])
    .optional(),
  installments: z.coerce.number().min(1).max(36).default(1).optional(),
  paymentMethod: z.enum(['credit', 'debit', 'pix']).optional(),

  // receiptFiles: z
  //   .instanceof(FileList)
  //   .optional()
  //   .refine(files => !files || files.length === 0 || Array.from(files).every(file => file instanceof File), {
  //     message: "Expected file(s)"
  //   })
  //   .refine(files => !files || Array.from(files).every(file => ACCEPTED_IMAGE_TYPES.includes(file.type)), {
  //     message: "Only .jpg, .jpeg, .png, .webp allowed"
  //   })
  receiptUrl: z.any().optional().nullable(),
  imageUrl: z.string().optional(),

  accountId: z.string().uuid().nullable().optional(),
  items: z.array(TransactionItemSchema).optional(),
})

export type CreateTransactionSchemaType = z.infer<
  typeof CreateTransactionSchema
>
