import { prisma } from '@/lib/prisma'
import { currentUser } from '@clerk/nextjs/server'
import { syncCurrentUser } from '@/lib/sync-user'

export async function GET() {
  const user = await currentUser()
  
  // VERIFICAR SE O USUARIO EXISTE NO CLERK
  if (!user) {
    return Response.json({ error: 'Não autenticado' }, { status: 401 })
  }

  // VERIFICAR SE O USUARIO EXISTE NO BD
  const userDb = await prisma.user.findUnique({
    where: {
      clerkUserId: user.id,
    },
  })

  // USUARIO EXISTE NO BANCO DE DADOS
  const profile = userDb ?? await syncCurrentUser(user)
  if (!profile) return Response.json({ error: 'Perfil indisponível' }, { status: 503 })
  const userSettings = await prisma.userSettings.findUnique({ where: { userId: profile.id } })
  return Response.json(userSettings)
}
