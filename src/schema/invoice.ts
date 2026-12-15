import { z } from 'zod'

// Item extraído da fatura pela IA e revisado pelo usuário antes da importação
export const InvoiceEntrySchema = z.object({
  date: z.string(), // YYYY-MM-DD (data da compra, como aparece na fatura)
  description: z.string().min(1),
  amount: z.coerce.number().positive(),
  isRecurring: z.boolean().default(false),
  installmentCurrent: z.coerce.number().int().min(1).nullable().optional(),
  installmentTotal: z.coerce.number().int().min(1).nullable().optional(),
  category: z.string().min(1, 'Selecione uma categoria'),
  // posição do lançamento entre lançamentos idênticos da mesma fatura; o
  // servidor recalcula a impressão digital a partir dele e dos demais campos
  occurrence: z.coerce.number().int().min(1).default(1),
})

export type InvoiceEntry = z.infer<typeof InvoiceEntrySchema>

export const ImportInvoiceSchema = z.object({
  accountId: z.string().uuid().nullable().optional(),
  issuer: z.string().nullable().optional(),
  dueDate: z.string().nullable().optional(),
  totalAmount: z.coerce.number().nullable().optional(),
  imageUrls: z.array(z.string()).default([]),
  entries: z.array(InvoiceEntrySchema).min(1, 'Selecione ao menos uma despesa'),
})

export type ImportInvoiceSchemaType = z.infer<typeof ImportInvoiceSchema>
