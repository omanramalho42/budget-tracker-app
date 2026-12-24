import { UNCATEGORIZED } from '@/lib/constants'
import { prisma } from '@/lib/prisma'

export function uncategorized(userId: string, type: 'income' | 'expanse') {
  const key = { userId, type, name: UNCATEGORIZED }
  return prisma.category.upsert({
    where: { name_userId_type: key },
    create: { ...key, icon: '🏷️' },
    update: {},
  })
}
