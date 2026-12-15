import { currentUser } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import { OverviewQuerySchema } from '../../../../schema/overview'
import { prisma } from '@/lib/prisma'
import { endOfDay, startOfDay } from 'date-fns'

export async function GET(request: Request) {
  const user = await currentUser()

  if (!user) {
    redirect('/sign-in?redirect=stats-categories')
  }
  
  // VERIFICAR SE O USUARIO EXISTE NO BD
  const userDb = await prisma.user.findFirst({
    where: {
      clerkUserId: user.id,
    },
  })

  if(userDb) {
    const { searchParams } = new URL(request.url)
    const from = searchParams.get('from')
    const to = searchParams.get('to')
    // filtro opcional por conta bancária
    const accountId = searchParams.get('accountId') || undefined
  
    const queryParams = OverviewQuerySchema.safeParse({
      from,
      to,
    })
  
    if (!queryParams.success) {
      throw new Error(queryParams.error.message)
    }
  
    const stats = await getCategoriesStats(
      userDb.id,
      queryParams.data.from,
      queryParams.data.to,
      accountId,
    )
  
    return Response.json(stats)
  }
}

export type GetCategoriesStatsResponseType = Awaited<
  ReturnType<typeof getCategoriesStats>
>

async function getCategoriesStats(
  userId: string,
  from: Date,
  to: Date,
  accountId?: string,
) {
  const stats = await prisma.transaction.groupBy({
    by: ['type', 'categoryId', 'categoryIcon'],
    where: {
      isActive: true,
      userId,
      ...(accountId && { accountId }),
      date: {
        gte: startOfDay(from),
        lte: endOfDay(to),
      },
    },
    _sum: {
      amount: true,
    },
    orderBy: {
      _sum: {
        amount: 'desc',
      },
    },
  })

  const categoryIds = stats.map((s) => s.categoryId)

  const categories = await prisma.category.findMany({
    where: {
      id: { in: categoryIds },
    },
    select: {
      id: true,
      name: true,
      icon: true,
    },
  })

  const categoriesMap = new Map(
    categories.map((c) => [c.id, c]),
  )

  const enrichedStats = stats.map((stat) => ({
    ...stat,
    category: categoriesMap.get(stat.categoryId),
  }))

  return enrichedStats
}
