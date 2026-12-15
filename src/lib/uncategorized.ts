import { prisma } from '@/lib/prisma'

export function uncategorized(userId: string, type: 'income' | 'expanse') {
  const key = { userId, type, name: 'Sem categoria' }
  return prisma.category.upsert({
    where: { name_userId_type: key },
    create: { ...key, icon: '🏷️' },
    update: {},
  })
}
