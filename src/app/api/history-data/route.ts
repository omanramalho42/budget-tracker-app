import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { currentUser } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import { Period, Timeframe } from '@/lib/types'
import { getDaysInMonth } from 'date-fns'

const getHistoryDataSchema = z.object({
  timeframe: z.enum(['month', 'year']),
  month: z.coerce.number().int().min(0).max(11).default(0),
  year: z.coerce.number().int().min(2000).max(3000),
})

export async function GET(request: Request) {
  const user = await currentUser()

  if (!user) {
    redirect('/sign-in?redirect=history-data')
  }

  // VERIFICAR SE O USUARIO EXISTE NO BD
  const userDb = await prisma.user.findFirst({
    where: {
      clerkUserId: user.id,
    },
  })

  if (userDb) {
    const { searchParams } = new URL(request.url)
    const timeframe = searchParams.get('timeframe')
    const year = searchParams.get('year')
    const month = searchParams.get('month')

    const queryParams = getHistoryDataSchema.safeParse({
      timeframe,
      month,
      year,
    })

    if (!queryParams.success) {
      return Response.json(queryParams.error.message, {
        status: 400,
      })
    }

    const data = await getHistoryData(
      userDb.id,
      queryParams.data.timeframe,
      {
        month: queryParams.data.month,
        year: queryParams.data.year,
      },
      searchParams.get('accountId'),
    )

    return Response.json(data)
  }
}

export type GetHistoryDataResponseType = Awaited<
  ReturnType<typeof getHistoryData>
>

async function getHistoryData(
  userId: string,
  timeframe: Timeframe,
  period: Period,
  accountId: string | null,
) {
  const { year, month } = period
  const monthly = timeframe === 'month'
  const start = new Date(Date.UTC(year, monthly ? month : 0, 1))
  const end = new Date(
    Date.UTC(monthly ? year : year + 1, monthly ? month + 1 : 0, 1),
  )
  const totals = await prisma.$queryRaw<
    { bucket: number; expense: number; income: number }[]
  >`
    SELECT
      CASE WHEN ${monthly} THEN EXTRACT(DAY FROM "date")
           ELSE EXTRACT(MONTH FROM "date") END::int AS bucket,
      COALESCE(SUM(amount) FILTER (WHERE type = 'expanse'), 0) AS expense,
      COALESCE(SUM(amount) FILTER (WHERE type = 'income'), 0) AS income
    FROM "Transaction"
    WHERE "userId" = ${userId} AND "isActive" AND "date" >= ${start} AND "date" < ${end}
      AND (${accountId}::text IS NULL OR "accountId" = ${accountId})
    GROUP BY 1
  `
  if (!totals.length) return []
  const byBucket = new Map(totals.map((row) => [row.bucket, row]))
  const count = monthly ? getDaysInMonth(new Date(year, month)) : 12

  return Array.from({ length: count }, (_, index) => {
    const total = byBucket.get(index + 1)
    return {
      year,
      month: monthly ? month : index,
      ...(monthly && { day: index + 1 }),
      expense: total?.expense ?? 0,
      income: total?.income ?? 0,
    }
  })
}
