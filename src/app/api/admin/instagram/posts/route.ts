import { isAdmin } from '@/lib/admin'
import { getAdminPosts } from '@/lib/instagram-posts'

export const dynamic = 'force-dynamic'

export async function GET() {
  // 404, e não 403: quem não é admin nem fica sabendo que a rota existe
  if (!(await isAdmin())) return new Response(null, { status: 404 })
  return Response.json(await getAdminPosts(), {
    headers: { 'Cache-Control': 'no-store' },
  })
}
