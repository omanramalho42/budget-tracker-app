'use server'

import { redirect } from 'next/navigation'
import { z } from 'zod'

import { getCredits } from '@/lib/assistant/credits'
import { listMemories } from '@/lib/assistant/memory'
import { sessionUserId } from '@/lib/assistant/session'
import { prisma } from '@/lib/prisma'

async function requireUserId() {
  const userId = await sessionUserId()
  if (!userId) redirect('/sign-in')
  return userId
}

const idSchema = z.string().uuid()

export async function GetAssistantCredits() {
  return getCredits(await requireUserId())
}

export async function ListConversations() {
  const userId = await requireUserId()
  return prisma.assistantConversation.findMany({
    // uma chamada que caiu antes de alguém falar não vira histórico
    where: { userId, messages: { some: {} } },
    orderBy: { updatedAt: 'desc' },
    take: 100,
    select: {
      id: true,
      title: true,
      updatedAt: true,
      messages: {
        orderBy: { position: 'desc' },
        take: 1,
        select: { content: true, voice: true },
      },
    },
  })
}

export type ConversationSummary = Awaited<
  ReturnType<typeof ListConversations>
>[number]

export async function GetConversation(id: string) {
  const userId = await requireUserId()
  return prisma.assistantConversation.findFirst({
    where: { id: idSchema.parse(id), userId },
    select: {
      id: true,
      title: true,
      messages: {
        orderBy: { position: 'asc' },
        select: {
          id: true,
          role: true,
          content: true,
          voice: true,
          createdAt: true,
        },
      },
    },
  })
}

export async function DeleteConversation(id: string) {
  const userId = await requireUserId()
  await prisma.assistantConversation.deleteMany({
    where: { id: idSchema.parse(id), userId },
  })
}

export async function ListMemories() {
  return listMemories(await requireUserId())
}

export async function DeleteMemory(id: string) {
  const userId = await requireUserId()
  await prisma.assistantMemory.deleteMany({
    where: { id: idSchema.parse(id), userId },
  })
}
