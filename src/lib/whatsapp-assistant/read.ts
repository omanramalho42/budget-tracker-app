import 'server-only'
import { prisma } from '@/lib/prisma'
import { analyzeFinancialDocument } from './analyze'
import type { DocumentReading } from './document'

/** Lê a foto com o nome e as categorias da pessoa, no WhatsApp e no chat. */
export async function readDocumentFor(
  userId: string,
  imageUrl: string,
  effort: 'low' | 'medium',
  feature?: 'whatsapp' | 'receipt',
): Promise<DocumentReading> {
  const [user, categories] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { firstName: true, lastName: true },
    }),
    prisma.category.findMany({
      where: { userId },
      select: { name: true, type: true },
    }),
  ])
  const names = (type: string) =>
    categories.filter((c) => c.type === type).map((c) => c.name)
  return analyzeFinancialDocument(
    imageUrl,
    {
      userId,
      holder: [user?.firstName, user?.lastName].filter(Boolean).join(' '),
      categories: { expanse: names('expanse'), income: names('income') },
    },
    effort,
    feature,
  )
}
