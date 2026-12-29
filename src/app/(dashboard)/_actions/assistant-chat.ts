'use server'

import { redirect } from 'next/navigation'
import { z } from 'zod'

import { getCredits } from '@/lib/assistant/credits'
import { documentView } from '@/lib/assistant/document-view'
import { listMemories } from '@/lib/assistant/memory'
import { sessionUserId } from '@/lib/assistant/session'
import { prisma } from '@/lib/prisma'
import { isReceiptPhoto } from '@/lib/receipt-photos'
import { ReminderSchema } from '@/schema/reminder'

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
  const conversation = await prisma.assistantConversation.findFirst({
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
          reaction: true,
          photoUrl: true,
          createdAt: true,
          reminderDrafts: {
            orderBy: { createdAt: 'asc' },
            select: { id: true, data: true, currency: true, reminderId: true },
          },
          purchases: { orderBy: { createdAt: 'asc' }, select: { id: true } },
          documents: {
            orderBy: { createdAt: 'asc' },
            select: { id: true, status: true, direction: true, data: true },
          },
          receipts: {
            orderBy: { position: 'asc' },
            select: {
              id: true,
              transaction: {
                select: { receiptUrl: true, description: true, date: true },
              },
              proof: {
                select: {
                  url: true,
                  createdAt: true,
                  wish: { select: { title: true, boughtAt: true } },
                },
              },
            },
          },
        },
      },
    },
  })
  return (
    conversation && {
      ...conversation,
      messages: conversation.messages.map((message) => ({
        ...message,
        reminderDrafts: message.reminderDrafts.map((draft) => ({
          ...draft,
          data: ReminderSchema.parse(draft.data),
        })),
        photoUrl: isReceiptPhoto(message.photoUrl) ? message.photoUrl : null,
        documents: message.documents.map(documentView),
        receipts: message.receipts.flatMap(({ id, transaction, proof }) => {
          const shown = proof
            ? {
                url: proof.url,
                description: proof.wish.title,
                date: proof.wish.boughtAt ?? proof.createdAt,
              }
            : transaction && {
                url: transaction.receiptUrl,
                description: transaction.description,
                date: transaction.date,
              }
          const url = shown?.url ?? null
          return shown && isReceiptPhoto(url) ? [{ ...shown, id, url }] : []
        }),
      })),
    }
  )
}

export type SavedReminderDraft = NonNullable<
  Awaited<ReturnType<typeof GetConversation>>
>['messages'][number]['reminderDrafts'][number]

export type ShownReceipt = NonNullable<
  Awaited<ReturnType<typeof GetConversation>>
>['messages'][number]['receipts'][number]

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
