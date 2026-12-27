import { sessionUserId } from '@/lib/assistant/session'
import { searchPurchase } from '@/lib/services/purchase-agent'
import { PurchaseIdSchema } from '@/schema/purchase'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

/**
 * Busca as ofertas de um pacote. É uma rota, e não uma server action, porque
 * demora: as actions rodam em fila e travariam os botões do cartão.
 */
export async function POST(
  _request: Request,
  { params }: { params: { id: string } },
) {
  const userId = await sessionUserId()
  if (!userId) return new Response(null, { status: 401 })
  const id = PurchaseIdSchema.safeParse(params.id)
  if (!id.success) return new Response(null, { status: 400 })
  await searchPurchase(userId, id.data)
  return new Response(null, { status: 204 })
}
