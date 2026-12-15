'use server'

import { importCardInvoice as save } from './invoice'
import type { ImportInvoiceSchemaType } from '@/schema/invoice'

export async function importCardInvoice(input: ImportInvoiceSchemaType) {
  return save(input)
}
