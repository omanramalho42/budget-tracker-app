import { getTranslations } from 'next-intl/server'

import { isAdmin } from '@/lib/admin'
import { toCsv } from '@/lib/csv'
import { reachableLeads, readLead } from '@/lib/diagnosis-leads'
import { AdminLeadsSchema } from '@/schema/admin'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  // 404, e não 403: quem não é admin nem fica sabendo que a rota existe
  if (!(await isAdmin())) return new Response(null, { status: 404 })
  const query = AdminLeadsSchema.safeParse(
    Object.fromEntries(new URL(request.url).searchParams),
  )
  if (!query.success)
    return Response.json({ error: 'Filtro inválido' }, { status: 400 })
  const [t, d, leads] = await Promise.all([
    getTranslations('LeadsCard'),
    getTranslations('Diagnosis'),
    reachableLeads(query.data.status),
  ])
  const columns = [
    'email',
    'score',
    'profile',
    'goal',
    'status',
    'date',
  ] as const
  const rows = leads.map((lead) => {
    const { profile, goal } = readLead({ ...lead, leak: null, firstStep: '' })
    return [
      lead.email,
      lead.score,
      d(`profile_${profile}`),
      d(`goal_${goal}`),
      t(`status_${lead.status}`),
      lead.createdAt.toISOString().slice(0, 10),
    ]
  })
  return new Response(toCsv([columns.map((name) => t(name)), ...rows]), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="leads-diagnostico.csv"',
      'Cache-Control': 'no-store',
    },
  })
}
