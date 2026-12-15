import { prisma } from '@/lib/prisma'
import { currentUser } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'

// @typescript-eslint/no-unused-vars
export async function GET(request: Request) {
  const user = await currentUser()

  if (!user) {
    redirect('/sign-in?redirect=history-periods')
  }

  // VERIFICAR SE O USUARIO EXISTE NO BD
  const userDb = await prisma.user.findFirst({
    where: {
      clerkUserId: user.id,
    },
  })

  if (request.method !== 'GET') return

  if (userDb) {
    const periods = await getHistoryPeriods(userDb.id)

    return Response.json(periods)
  }
}

export type GetHistoryPeriodsResponseType = Awaited<
  ReturnType<typeof getHistoryPeriods>
>

async function getHistoryPeriods(userId: string) {
  const years = await prisma.$queryRaw<{ year: number }[]>`
    SELECT DISTINCT EXTRACT(YEAR FROM "date")::int AS year
    FROM "Transaction"
    WHERE "userId" = ${userId} AND "isActive"
    ORDER BY year
  `
  return years.length
    ? years.map(({ year }) => year)
    : [new Date().getFullYear()]
}
