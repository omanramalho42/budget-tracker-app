import 'server-only'
import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { HISTORY_LIMIT } from './config'
import type { FoundReceipt } from '@/lib/receipt-photo-store'
import type { PurchaseDraft } from '@/lib/services/purchase-agent'
import type { DocumentDraftInput } from './chat-photo'
import type { Draft } from './reminder-tool'
import type { Turn } from './transcript'

const title = (text: string) => {
  const line = text.replace(/\s+/g, ' ').trim()
  return line.length > 60 ? `${line.slice(0, 59).trimEnd()}…` : line
}

/**
 * Abre a conversa pedida ou começa outra, que ganha o título na primeira fala.
 * Null se ela não for da pessoa.
 */
export async function openConversation(
  userId: string,
  input: { conversationId?: string; assistantId?: string },
) {
  const select = { id: true, assistantId: true }
  if (input.conversationId) {
    return prisma.assistantConversation.findFirst({
      where: { id: input.conversationId, userId },
      select,
    })
  }
  if (
    input.assistantId &&
    !(await prisma.financialAssistant.findFirst({
      where: { id: input.assistantId, userId },
      select: { id: true },
    }))
  )
    return null
  return prisma.assistantConversation.create({
    data: { userId, assistantId: input.assistantId, title: '' },
    select,
  })
}

export async function saveTurns(
  conversationId: string,
  turns: (Turn & { id?: string; photoUrl?: string })[],
  voice: boolean,
) {
  if (!turns.length) return
  const first = turns.find(({ role }) => role === 'user')
  await prisma.$transaction([
    prisma.assistantMessage.createMany({
      data: turns.map((turn) => ({ ...turn, conversationId, voice })),
    }),
    prisma.assistantConversation.update({
      where: { id: conversationId },
      data: { updatedAt: new Date() },
    }),
    ...(first
      ? [
          prisma.assistantConversation.updateMany({
            where: { id: conversationId, title: '' },
            data: { title: title(first.content) },
          }),
        ]
      : []),
  ])
}

/** Guarda a reação do Monny a uma mensagem da pessoa. */
export const saveReaction = (messageId: string, reaction: string) =>
  prisma.assistantMessage.update({
    where: { id: messageId },
    data: { reaction },
    select: { id: true },
  })

/** A resposta escrita, com o que espera o toque da pessoa e as fotos. */
export const saveAnswer = (
  conversationId: string,
  content: string,
  drafts: Draft[],
  receipts: FoundReceipt[],
  purchases: PurchaseDraft[],
  documents: DocumentDraftInput[] = [],
) =>
  prisma.assistantConversation.update({
    where: { id: conversationId },
    data: {
      updatedAt: new Date(),
      messages: {
        create: {
          role: 'assistant',
          content,
          reminderDrafts: { create: drafts },
          purchases: { create: purchases },
          documents: {
            create: documents.map(({ data, ...draft }) => ({
              ...draft,
              data: data as unknown as Prisma.InputJsonValue,
            })),
          },
          receipts: {
            create: receipts.map(({ transactionId, proofId }, position) => ({
              transactionId,
              proofId,
              position,
            })),
          },
        },
      },
    },
    select: { id: true },
  })

/** As últimas mensagens, da mais antiga para a mais nova. */
export async function recentTurns(conversationId: string): Promise<Turn[]> {
  const rows = await prisma.assistantMessage.findMany({
    where: { conversationId },
    orderBy: { position: 'desc' },
    take: HISTORY_LIMIT,
    select: { role: true, content: true },
  })
  return rows.reverse().map(({ role, content }) => ({
    role: role === 'user' ? 'user' : 'assistant',
    content,
  }))
}
