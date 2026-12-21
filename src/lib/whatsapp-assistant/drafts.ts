import 'server-only'
import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { updateTransactionHistory } from '@/lib/update-transaction-history'
import type { DocumentAnalysis } from './analyze'
import type { ButtonAction } from './templates'
import { checkBudgetsAfterWrite } from '@/lib/budgets'

export const DRAFT_TTL_MS = 24 * 60 * 60 * 1000

const kindLabels: Record<DocumentAnalysis['kind'], string> = {
  receipt: '🧾 Cupom fiscal',
  invoice: '📄 Nota fiscal',
  card_statement: '💳 Fatura do cartão',
  transfer: '💸 Comprovante de transferência',
}

const brl = (value: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(
    value,
  )
const brDate = (iso: string) => iso.split('-').reverse().join('/')

type DraftContext = {
  analysis: DocumentAnalysis
  accountId: string | null
  accountName: string | null
}

/** Texto curto que vai no corpo da mensagem com os botões. */
export function draftSummary({ analysis, accountName }: DraftContext) {
  const lines = [kindLabels[analysis.kind]]
  if (analysis.kind === 'card_statement') {
    lines.push(
      `${analysis.issuer || 'Cartão'}${analysis.dueDate ? ` • vence ${brDate(analysis.dueDate)}` : ''}`,
      `${analysis.entries.length} lançamentos • total ${brl(analysis.amount)}`,
    )
    if (accountName) lines.push(`Conta: ${accountName}`)
    lines.push('', 'Importo todos os lançamentos como gastos?')
    return lines.join('\n')
  }

  if (analysis.counterparty) lines.push(analysis.counterparty)
  lines.push(`${brl(analysis.amount)} em ${brDate(analysis.date)}`)
  const details = []
  if (analysis.items.length)
    details.push(
      `${analysis.items.length} ${analysis.items.length === 1 ? 'item' : 'itens'}`,
    )
  details.push(`Categoria: ${analysis.category || 'Sem categoria'}`)
  lines.push(details.join(' • '))
  lines.push(
    '',
    analysis.direction === 'income'
      ? 'Entendi como uma *entrada*. Confirma?'
      : 'Entendi como um *gasto*. Confirma?',
  )
  return lines.join('\n')
}

/** Escolhe a conta do cartão pelo emissor da fatura, ou a padrão. */
export async function matchAccount(userId: string, analysis: DocumentAnalysis) {
  if (analysis.kind !== 'card_statement') return null
  const cards = await prisma.bankAccount.findMany({
    where: { userId, type: 'CREDIT_CARD' },
    select: { id: true, name: true, institution: true, isDefault: true },
  })
  const issuer = (analysis.issuer ?? '').toLowerCase()
  const byIssuer =
    issuer &&
    cards.find((card) =>
      [card.name, card.institution ?? '']
        .map((value) => value.toLowerCase())
        .some(
          (value) =>
            value && (value.includes(issuer) || issuer.includes(value)),
        ),
    )
  return byIssuer || cards.find((card) => card.isDefault) || cards[0] || null
}

export async function createDraft(input: {
  userId: string
  from: string
  messageSid: string
  analysis: DocumentAnalysis
}) {
  const account = await matchAccount(input.userId, input.analysis)
  const context: DraftContext = {
    analysis: input.analysis,
    accountId: account?.id ?? null,
    accountName: account?.name ?? null,
  }
  // um novo documento substitui o que ainda esperava resposta
  await prisma.whatsAppDraft.updateMany({
    where: {
      userId: input.userId,
      status: 'pending',
      messageSid: { not: input.messageSid },
    },
    data: { status: 'cancelled' },
  })
  const draft = await prisma.whatsAppDraft.upsert({
    where: { messageSid: input.messageSid },
    create: {
      userId: input.userId,
      from: input.from,
      messageSid: input.messageSid,
      kind: input.analysis.kind,
      direction: input.analysis.direction,
      data: context as unknown as Prisma.InputJsonValue,
      expiresAt: new Date(Date.now() + DRAFT_TTL_MS),
    },
    update: {},
  })
  return { draft, context }
}

export function findPendingDraft(userId: string) {
  return prisma.whatsAppDraft.findFirst({
    where: { userId, status: 'pending', expiresAt: { gt: new Date() } },
    orderBy: { createdAt: 'desc' },
  })
}

async function categoryFor(
  tx: Prisma.TransactionClient,
  userId: string,
  type: 'expanse' | 'income',
  name: string | null,
) {
  if (name) {
    const found = await tx.category.findFirst({
      where: { userId, type, name: { equals: name, mode: 'insensitive' } },
    })
    if (found) return found
  }
  const key = { userId, type, name: 'Sem categoria' }
  return tx.category.upsert({
    where: { name_userId_type: key },
    create: { ...key, icon: '🏷️' },
    update: {},
  })
}

/** Grava os lançamentos do rascunho. Devolve quantos foram criados. */
async function persist(
  userId: string,
  draft: { messageSid: string; direction: string },
  { analysis, accountId }: DraftContext,
) {
  return prisma.$transaction(
    async (tx) => {
      const base = `whatsapp:${draft.messageSid}`
      if (analysis.kind === 'card_statement') {
        const category = await categoryFor(tx, userId, 'expanse', null)
        const invoice = await tx.invoiceImport.create({
          data: {
            userId,
            accountId,
            issuer: analysis.issuer,
            dueDate: analysis.dueDate
              ? new Date(`${analysis.dueDate}T00:00:00Z`)
              : null,
            totalAmount: analysis.amount,
            imageUrls: [],
          },
        })
        const created = []
        for (let index = 0; index < analysis.entries.length; index++) {
          const entry = analysis.entries[index]
          const fingerprint = `${base}:${index}`
          const exists = await tx.transaction.findUnique({
            where: { userId_fingerprint: { userId, fingerprint } },
            select: { id: true },
          })
          if (exists) continue
          const installment =
            entry.installmentCurrent && entry.installmentTotal
              ? ` (${entry.installmentCurrent}/${entry.installmentTotal})`
              : ''
          created.push(
            await tx.transaction.create({
              data: {
                userId,
                fingerprint,
                amount: entry.amount,
                date: new Date(`${entry.date}T00:00:00Z`),
                description: `${entry.description}${installment}`,
                type: 'expanse',
                categoryId: category.id,
                categoryIcon: category.icon,
                paymentMethod: 'CARD',
                accountId,
                invoiceImportId: invoice.id,
                sourceApp: 'whatsapp',
                sourceRefLabel: analysis.issuer,
              },
            }),
          )
        }
        await updateTransactionHistory(tx, userId, created, 1)
        return created.length
      }

      const exists = await tx.transaction.findUnique({
        where: { userId_fingerprint: { userId, fingerprint: base } },
        select: { id: true },
      })
      if (exists) return 0
      const type = draft.direction === 'income' ? 'income' : 'expanse'
      const category = await categoryFor(
        tx,
        userId,
        type,
        // a categoria sugerida era do outro tipo se o usuário inverteu
        type === analysis.direction ? analysis.category : null,
      )
      const transaction = await tx.transaction.create({
        data: {
          userId,
          fingerprint: base,
          amount: analysis.amount,
          date: new Date(`${analysis.date}T00:00:00Z`),
          description:
            analysis.description ||
            analysis.counterparty ||
            kindLabels[analysis.kind].slice(3),
          type,
          categoryId: category.id,
          categoryIcon: category.icon,
          paymentMethod: analysis.kind === 'transfer' ? 'BANK_TRANSFER' : null,
          sourceApp: 'whatsapp',
          sourceRefId: analysis.cnpj,
          sourceRefLabel: analysis.counterparty,
          items: { create: analysis.items },
        },
      })
      await updateTransactionHistory(tx, userId, [transaction], 1)
      return 1
    },
    { timeout: 30_000 },
  )
}

export type DraftOutcome =
  | { status: 'none' }
  | { status: 'cancelled' }
  | { status: 'flipped'; summary: string; kind: string; direction: string }
  | { status: 'confirmed'; created: number; reply: string }

/** Aplica a resposta do usuário ao rascunho pendente mais recente. */
export async function applyDraftAction(
  userId: string,
  action: ButtonAction,
): Promise<DraftOutcome> {
  const draft = await findPendingDraft(userId)
  if (!draft) return { status: 'none' }
  const context = draft.data as unknown as DraftContext

  if (action === 'cancel') {
    await prisma.whatsAppDraft.update({
      where: { id: draft.id },
      data: { status: 'cancelled' },
    })
    return { status: 'cancelled' }
  }

  if (action === 'flip' && draft.kind !== 'card_statement') {
    const direction = draft.direction === 'income' ? 'expanse' : 'income'
    const next: DraftContext = {
      ...context,
      analysis: { ...context.analysis, direction, category: null },
    }
    await prisma.whatsAppDraft.update({
      where: { id: draft.id },
      data: { direction, data: next as unknown as Prisma.InputJsonValue },
    })
    return {
      status: 'flipped',
      summary: draftSummary(next),
      kind: draft.kind,
      direction,
    }
  }

  // só um clique confirma: o rascunho sai de "pending" antes de gravar
  const { count } = await prisma.whatsAppDraft.updateMany({
    where: { id: draft.id, status: 'pending' },
    data: { status: 'confirmed' },
  })
  if (count === 0) return { status: 'none' }
  let created: number
  try {
    created = await persist(userId, draft, context)
  } catch (error) {
    await prisma.whatsAppDraft.update({
      where: { id: draft.id },
      data: { status: 'pending' },
    })
    throw error
  }

  if (created > 0 && draft.direction !== 'income') {
    await checkBudgetsAfterWrite(userId)
  }

  const { analysis } = context
  const reply =
    analysis.kind === 'card_statement'
      ? `✅ Importei ${created} lançamentos da fatura (${brl(analysis.amount)}). Já aparecem no app.`
      : `✅ ${draft.direction === 'income' ? 'Entrada' : 'Gasto'} de ${brl(analysis.amount)} registrado em ${brDate(analysis.date)}. Já aparece no app.`
  return { status: 'confirmed', created, reply }
}
