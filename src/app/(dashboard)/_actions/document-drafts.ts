'use server'

import { redirect } from 'next/navigation'
import { z } from 'zod'

import { getRegion } from '@/i18n/region'
import type { DocumentContext } from '@/lib/assistant/document-view'
import { sessionUserId } from '@/lib/assistant/session'
import { notifyBudgetAfterExpense } from '@/lib/budget-after-write'
import { prisma } from '@/lib/prisma'
import { requestPriceSync } from '@/lib/shared-prices'
import { saveDocument } from '@/lib/whatsapp-assistant/drafts'
import { TEXTS } from '@/lib/whatsapp-assistant/texts'

async function requireUserId() {
  const userId = await sessionUserId()
  if (!userId) redirect('/sign-in')
  return userId
}

const SaveSchema = z.object({
  id: z.string().uuid(),
  direction: z.enum(['expanse', 'income']),
  accountId: z.string().nullable(),
})

/** Lança o documento que o Monny leu. Um toque repetido não duplica. */
export async function SaveDocumentDraft(form: z.infer<typeof SaveSchema>) {
  const { id, accountId, ...choice } = SaveSchema.parse(form)
  const userId = await requireUserId()
  const draft = await prisma.documentDraft.findFirst({
    where: { id, message: { conversation: { userId } } },
  })
  if (!draft) throw new Error('Draft not found')
  const context = draft.data as unknown as DocumentContext
  const statement = context.analysis.kind === 'card_statement'
  const direction = statement ? 'expanse' : choice.direction
  if (
    accountId &&
    !(await prisma.bankAccount.findFirst({
      where: {
        id: accountId,
        userId,
        currency: 'BRL',
        ...(statement && { type: 'CREDIT_CARD' as const }),
      },
      select: { id: true },
    }))
  )
    throw new Error('Account not found')

  // só um toque salva: o rascunho sai de "pending" antes de gravar
  const { count } = await prisma.documentDraft.updateMany({
    where: { id, status: 'pending' },
    data: { status: 'saved', direction },
  })
  if (!count) return
  try {
    const { language } = await getRegion()
    await saveDocument(
      TEXTS[language],
      userId,
      direction,
      { ...context, accountId },
      { base: `chat:${id}`, sourceApp: 'receipt', receiptUrl: draft.photoUrl },
    )
  } catch (error) {
    await prisma.documentDraft.update({
      where: { id },
      data: { status: 'pending', direction: draft.direction },
    })
    throw error
  }
  if (direction === 'expanse') {
    // já foi salvo: um aviso que falha não pode virar erro
    await notifyBudgetAfterExpense(userId, { enqueueOnly: true })
    await requestPriceSync(userId).catch(() =>
      console.error('Falha ao pedir a sincronização de preços'),
    )
  }
}

export async function DiscardDocumentDraft(id: string) {
  const draftId = z.string().uuid().parse(id)
  const userId = await requireUserId()
  await prisma.documentDraft.updateMany({
    where: {
      id: draftId,
      status: 'pending',
      message: { conversation: { userId } },
    },
    data: { status: 'discarded' },
  })
}
