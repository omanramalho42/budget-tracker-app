import { auth } from '@clerk/nextjs/server'
import { Prisma } from '@prisma/client'
import { getCustomAssistants } from '@/lib/financial-assistants'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

export async function GET() {
  const { userId: clerkUserId } = await auth()
  if (!clerkUserId)
    return Response.json({ error: 'Faça login novamente.' }, { status: 401 })

  try {
    const user = await prisma.user.findUnique({
      where: { clerkUserId },
      select: { id: true },
    })
    if (!user)
      return Response.json(
        { error: 'Conta ainda não sincronizada.' },
        { status: 404 },
      )
    return Response.json(await getCustomAssistants(user.id), {
      headers: { 'Cache-Control': 'private, no-store' },
    })
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2021'
    ) {
      return Response.json(
        {
          error:
            'A estrutura dos assistentes ainda precisa ser instalada no banco de dados do aplicativo.',
        },
        { status: 503 },
      )
    }
    console.error('Falha ao carregar os assistentes financeiros.', error)
    return Response.json(
      { error: 'A consulta aos assistentes falhou. Tente novamente.' },
      { status: 503 },
    )
  }
}
