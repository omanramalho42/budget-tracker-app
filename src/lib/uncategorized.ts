import type { Prisma } from '@prisma/client'
import { UNCATEGORIZED } from '@/lib/constants'
import { prisma } from '@/lib/prisma'

export function uncategorized(
  userId: string,
  type: 'income' | 'expanse',
  db: Pick<Prisma.TransactionClient, 'category'> = prisma,
) {
  const key = { userId, type, name: UNCATEGORIZED }
  return db.category.upsert({
    where: { name_userId_type: key },
    create: { ...key, icon: '🏷️' },
    update: {},
  })
}
