import 'server-only'
import { randomUUID } from 'node:crypto'
import { Prisma } from '@prisma/client'
import type { z } from 'zod'

import type { Region } from '@/i18n/config'
import { getUserTranslator } from '@/i18n/region'
import { verifiedNotificationContact } from '@/lib/budget-delivery'
import {
  diagnose,
  GOALS,
  LEAKS,
  levelOf,
  PROFILES,
  STEPS,
  type Answers,
} from '@/lib/diagnosis'
import { inngest } from '@/lib/inngest/client'
import { LEAD_NOTICE } from '@/lib/lead-notice'
import { withinLimit } from '@/lib/leads'
import { prisma } from '@/lib/prisma'
import type { AdminLeadsSchema, AdminLeadStatus } from '@/schema/admin'

/**
 * Guarda o contato de quem terminou o quiz e agenda a cópia do resultado e o
 * aviso ao admin. Responde false se houve pedidos demais.
 */
export async function saveDiagnosisLead(
  { email, ip, answers }: { email: string; ip: string; answers: Answers },
  { language, country }: Region,
) {
  if (!(await withinLimit(ip))) return false
  const { score, profile, steps } = diagnose(answers)
  const data = {
    language,
    country,
    score,
    profile,
    goal: answers.goal,
    leak: answers.leak ?? null,
    firstStep: steps[0],
    consentAt: new Date(),
    unsubscribedAt: null,
  }
  const lead = await prisma.diagnosisLead.upsert({
    where: { email },
    create: { ...data, email, token: randomUUID() },
    update: data,
    select: { id: true },
  })
  try {
    await inngest.send({
      name: 'app/diagnosis.lead.saved',
      data: { leadId: lead.id },
    })
  } catch (error) {
    // o contato já está no painel: a pessoa não precisa tentar de novo
    console.error('Falha ao agendar os avisos do lead do diagnóstico', error)
  }
  return true
}

/** As escolhas gravadas, de volta aos tipos do quiz. */
export function readLead(lead: {
  score: number
  profile: string
  goal: string
  leak: string | null
  firstStep: string
}) {
  return {
    level: levelOf(lead.score),
    profile: PROFILES.find((item) => item === lead.profile) ?? 'balanced',
    goal: GOALS.find((item) => item === lead.goal) ?? 'control',
    leak: LEAKS.find((item) => item === lead.leak),
    firstStep: STEPS.find((item) => item === lead.firstStep) ?? 'record',
  } as const
}

/** Contas do ADMIN_EMAIL, conferidas no Clerk como em `isAdmin`. */
async function adminIds() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  if (!email) return []
  const users = await prisma.user.findMany({
    where: { email: { equals: email, mode: 'insensitive' } },
    select: { id: true, clerkUserId: true },
  })
  const checked = await Promise.all(
    users.map(async ({ id, clerkUserId }) => {
      const contact = await verifiedNotificationContact(clerkUserId)
      return contact.email?.toLowerCase() === email ? id : null
    }),
  )
  return checked.filter((id) => id !== null)
}

/** Cria o aviso de cada admin, uma vez por lead. Devolve os que são novos. */
export async function recordLeadNotices(leadId: string) {
  const lead = await prisma.diagnosisLead.findFirst({
    where: { id: leadId, unsubscribedAt: null },
  })
  if (!lead) return []
  const notices: { id: string }[] = []
  for (const userId of await adminIds()) {
    const preferences = await prisma.budgetNotificationPreference.findUnique({
      where: { userId },
      select: { leadAlertsEnabled: true },
    })
    if (preferences?.leadAlertsEnabled === false) continue
    const t = await getUserTranslator(userId)
    notices.push(
      ...(await prisma.budgetNotification.createManyAndReturn({
        skipDuplicates: true,
        data: {
          userId,
          dedupeKey: `${LEAD_NOTICE}${userId}:${leadId}`,
          title: t('BudgetNotices.newLead'),
          message: t('BudgetNotices.newLeadDetail', {
            email: lead.email,
            score: lead.score,
            profile: t(`Diagnosis.profile_${readLead(lead).profile}`),
          }),
        },
        select: { id: true },
      })),
    )
  }
  return notices
}

const PAGE_SIZE = 25

/** O que aconteceu depois: sem conta, com conta ou assinante. */
export type LeadStatus = Exclude<AdminLeadStatus, 'all'>

type LeadRow = {
  id: string
  email: string
  score: number
  profile: string
  goal: string
  createdAt: Date
  unsubscribedAt: Date | null
  status: LeadStatus
}

const leads = Prisma.sql`
  select l.id, l.email, l.score, l.profile, l.goal, l."createdAt",
    l."unsubscribedAt",
    case
      when bool_or(b."subscriptionStatus" = 'active' and b."paidThrough" > now())
        then 'subscriber'
      when count(u.id) > 0 then 'account'
      else 'none'
    end as status
  from "DiagnosisLead" l
  left join "User" u on lower(u.email) = l.email
  left join "BillingAccount" b on b."userId" = u.id
  group by l.id`

export async function getDiagnosisLeads({
  status,
  page,
}: z.output<typeof AdminLeadsSchema>) {
  const where =
    status === 'all' ? Prisma.empty : Prisma.sql`where status = ${status}`
  const [rows, totals] = await Promise.all([
    prisma.$queryRaw<LeadRow[]>`
      select * from (${leads}) leads ${where}
      order by "createdAt" desc, id
      limit ${PAGE_SIZE} offset ${(page - 1) * PAGE_SIZE}`,
    prisma.$queryRaw<{ status: LeadStatus; total: number }[]>`
      select status, count(*)::int as total from (${leads}) leads
      group by status`,
  ])
  const count = (wanted: LeadStatus) =>
    totals.find((row) => row.status === wanted)?.total ?? 0
  const counts = {
    none: count('none'),
    account: count('account'),
    subscriber: count('subscriber'),
  }
  const all = counts.none + counts.account + counts.subscriber
  const total = status === 'all' ? all : counts[status]
  return {
    counts: { ...counts, all },
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    leads: rows.map(({ createdAt, unsubscribedAt, ...row }) => ({
      ...row,
      ...readLead({ ...row, leak: null, firstStep: '' }),
      createdAt: createdAt.toISOString(),
      left: unsubscribedAt !== null,
    })),
  }
}
export type DiagnosisLeads = Awaited<ReturnType<typeof getDiagnosisLeads>>

/** Para campanhas: só quem ainda aceita receber mensagens. */
export const reachableLeads = (status: AdminLeadStatus) =>
  prisma.$queryRaw<LeadRow[]>`
    select * from (${leads}) leads
    where "unsubscribedAt" is null
      ${status === 'all' ? Prisma.empty : Prisma.sql`and status = ${status}`}
    order by "createdAt" desc, id`
