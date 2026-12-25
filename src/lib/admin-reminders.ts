import 'server-only'
import type { z } from 'zod'

import { daysOf, PAGE_SIZE, startOf } from '@/lib/admin-metrics'
import { prisma } from '@/lib/prisma'
import type { AdminRemindersSchema } from '@/schema/admin'

// Só contagens e situações: nome, contato e valor de quem recebe não saem daqui.

const LATEST = 20

type Row = {
  id: string
  name: string
  email: string
  invites: number
  accepted: number
  declined: number
  messages: number
  delivered: number
  failed: number
  calls: number
  answered: number
  lastActivity: Date
  total: number
}

export async function getAdminReminders({
  period,
  page,
}: z.output<typeof AdminRemindersSchema>) {
  const since = startOf(daysOf(period))
  const latest = {
    where: { createdAt: { gte: since } },
    orderBy: { createdAt: 'desc' },
    take: LATEST,
    select: {
      id: true,
      createdAt: true,
      status: true,
      error: true,
      user: { select: { email: true } },
    },
  } as const
  const [rows, messages, calls] = await Promise.all([
    prisma.$queryRaw<Row[]>`
      with events as (
        select r."userId", 'invite' as kind, null as status, i."createdAt" as at
        from "ReminderInvite" i join "Reminder" r on r.id = i."reminderId"
        union all
        select r."userId", 'accepted', null, i."acceptedAt"
        from "ReminderInvite" i join "Reminder" r on r.id = i."reminderId"
        union all
        select r."userId", 'declined', null, i."declinedAt"
        from "ReminderInvite" i join "Reminder" r on r.id = i."reminderId"
        union all
        select "userId", 'message', status, "createdAt" from "DebtorMessage"
        union all
        select "userId", 'call', status, "createdAt" from "ReminderCall"
      )
      select u.id, concat_ws(' ', u."firstName", u."lastName") as name, u.email,
        count(*) filter (where kind = 'invite')::int as invites,
        count(*) filter (where kind = 'accepted')::int as accepted,
        count(*) filter (where kind = 'declined')::int as declined,
        count(*) filter (where kind = 'message'
          and status in ('sent', 'delivered', 'read'))::int as messages,
        count(*) filter (where kind = 'message'
          and status in ('delivered', 'read'))::int as delivered,
        count(*) filter (where status = 'failed')::int as failed,
        count(*) filter (where kind = 'call')::int as calls,
        count(*) filter (where kind = 'call' and status = 'answered')::int
          as answered,
        max(at) as "lastActivity",
        (count(*) over ())::int as total
      from events e join "User" u on u.id = e."userId"
      where at >= ${since}
      group by u.id
      order by "lastActivity" desc, u.id
      limit ${PAGE_SIZE} offset ${(page - 1) * PAGE_SIZE}`,
    prisma.debtorMessage.findMany({
      ...latest,
      select: { ...latest.select, channel: true },
    }),
    prisma.reminderCall.findMany(latest),
  ])
  return {
    pages: Math.max(1, Math.ceil((rows[0]?.total ?? 0) / PAGE_SIZE)),
    users: rows.map((row) => ({
      ...row,
      lastActivity: row.lastActivity.toISOString(),
    })),
    latest: [
      ...messages,
      ...calls.map((call) => ({ ...call, channel: 'call' })),
    ]
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, LATEST)
      .map(({ user, createdAt, ...row }) => ({
        ...row,
        email: user.email,
        createdAt: createdAt.toISOString(),
      })),
  }
}

export type AdminReminders = Awaited<ReturnType<typeof getAdminReminders>>
