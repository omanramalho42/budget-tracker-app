import { isAdmin } from '@/lib/admin'
import { getAdminInstagram } from '@/lib/instagram-replies'
import { AdminInstagramSchema } from '@/schema/admin'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  // 404, e não 403: quem não é admin nem fica sabendo que a rota existe
  if (!(await isAdmin())) return new Response(null, { status: 404 })
  const query = AdminInstagramSchema.safeParse(
    Object.fromEntries(new URL(request.url).searchParams),
  )
  if (!query.success)
    return Response.json({ error: 'Filtro inválido' }, { status: 400 })
  return Response.json(await getAdminInstagram(query.data), {
    headers: { 'Cache-Control': 'no-store' },
  })
}
