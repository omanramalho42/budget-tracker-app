import { currentUser } from '@clerk/nextjs/server'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

/**
 * Último lançamento criado pelo WhatsApp. O painel consulta isto em
 * intervalos curtos para atualizar as telas assim que um documento é
 * confirmado na conversa.
 */
export async function GET() {
  const user = await currentUser()
  if (!user) return new Response(null, { status: 401 })
  const userDb = await prisma.user.findUnique({
    where: { clerkUserId: user.id },
    select: { id: true, whatsappNumber: true },
  })
  if (!userDb) return new Response(null, { status: 404 })

  const last = userDb.whatsappNumber
    ? await prisma.transaction.findFirst({
        where: { userId: userDb.id, sourceApp: 'whatsapp' },
        orderBy: { createdAt: 'desc' },
        select: {
          createdAt: true,
          amount: true,
          type: true,
          description: true,
        },
      })
    : null

  return Response.json(
    {
      linked: Boolean(userDb.whatsappNumber),
      last: last && { ...last, createdAt: last.createdAt.toISOString() },
    },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}
