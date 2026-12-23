import { currentUser } from '@clerk/nextjs/server'

import { sessionUserId } from '@/lib/assistant/session'
import { prisma } from '@/lib/prisma'

import { MonnyChat } from './monny-chat'

/** Assistente personalizado escolhido em /assistente para guiar a conversa. */
async function findFocus(id: string | string[] | undefined) {
  const userId = typeof id === 'string' ? await sessionUserId() : null
  if (!userId || typeof id !== 'string') return null
  return prisma.financialAssistant.findFirst({
    where: { id, userId },
    select: { id: true, name: true, kind: true },
  })
}

export default async function ConversationPage({
  searchParams,
}: {
  searchParams: { assistente?: string | string[] }
}) {
  const [user, focus] = await Promise.all([
    currentUser(),
    findFocus(searchParams.assistente),
  ])
  return <MonnyChat firstName={user?.firstName ?? null} focus={focus} />
}
