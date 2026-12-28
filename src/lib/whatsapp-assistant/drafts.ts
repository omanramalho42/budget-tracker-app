import 'server-only'
import type { Prisma, WhatsAppDraft } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { updateTransactionHistory } from '@/lib/update-transaction-history'
import {
  installmentCount,
  splitInstallments,
  type DocumentAnalysis,
} from './document'
import { formatDate, formatMoney } from './format'
import { normalizeReply } from './languages'
import type { ButtonAction } from './templates'
import type { Texts } from './texts'
import {
  companyContextFor,
  offerCompany,
  type CompanyContext,
} from './company'
import { notifyBudgetAfterExpense } from '@/lib/budget-after-write'
import { inngest } from '@/lib/inngest/client'
import { requestPriceSync } from '@/lib/shared-prices'

export const DRAFT_TTL_MS = 24 * 60 * 60 * 1000
// tempo para completar um pedido que veio sem o valor
const INCOMPLETE_TTL_MS = 15 * 60 * 1000

/** "2x de R$ 84,95", ou null se for à vista. */
function installmentPlan(
  t: Texts,
  analysis: DocumentAnalysis,
  direction: string,
) {
  const count = installmentCount(analysis, direction)
  if (count === 1) return null
  const [first, second] = splitInstallments(
    analysis.amount,
    analysis.date,
    count,
  ).map(({ amount }) => formatMoney(t, amount))
  return first === second
    ? t.equalInstallments(count, first)
    : t.unevenInstallments(count, first, second)
}

type DraftContext = CompanyContext & {
  analysis: DocumentAnalysis
  accountId: string | null
  accountName: string | null
  accountChoices?: { id: string; name: string }[]
  accountPage?: number
  accountPromptSid?: string
  accountNavigationSid?: string
  /** O que a pessoa pediu, quando o lançamento não veio de um documento. */
  requestText?: string
}

const accountPageSize = 10
export const accountNameKey = (name: string) =>
  name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()

function accountPrompt(t: Texts, context: DraftContext) {
  const choices = context.accountChoices ?? []
  const page = context.accountPage ?? 0
  const start = page * accountPageSize
  const list = choices.slice(start, start + accountPageSize)
  return [
    t.askAccount,
    ...list.map(
      (account, index) =>
        `${start + index + 1}. ${account.name.slice(0, 65)}${account.id === context.accountId ? ` ${t.suggestedMark}` : ''}`,
    ),
    `0. ${t.withoutAccount}`,
    ...(start > 0 ? [t.previousAccounts] : []),
    ...(start + list.length < choices.length ? [t.moreAccounts] : []),
    t.howToDiscard,
  ].join('\n')
}

type AccountReply =
  | { page: 1 | -1 }
  | { account: { id: string; name: string } | null }

/** Lê a resposta à lista de contas: número, nome, "mais" ou "voltar". */
function readAccountReply(
  t: Texts,
  choices: { id: string; name: string }[],
  text: string | undefined,
): AccountReply | null {
  const reply = normalizeReply(text)
  const says = (words: string[]) => words.map(normalizeReply).includes(reply)
  // o nome da conta vence as palavras: ela pode se chamar "Mais"
  const named = choices.filter(({ name }) => normalizeReply(name) === reply)
  if (reply && named.length === 1) return { account: named[0] }
  if (says(t.words.more)) return { page: 1 }
  if (says(t.words.back)) return { page: -1 }
  if (reply === '0' || says(t.words.noAccount)) return { account: null }
  const picked = /^\d+$/.test(reply) ? choices[Number(reply) - 1] : undefined
  return picked ? { account: picked } : null
}

/** O texto responde à lista de contas que está aberta no rascunho? */
export function answersAccountList(
  t: Texts,
  draft: WhatsAppDraft,
  text: string | undefined,
) {
  const { accountChoices } = draft.data as unknown as DraftContext
  return Boolean(
    accountChoices && readAccountReply(t, accountChoices, text),
  )
}

/** Texto curto que vai no corpo da mensagem com os botões. */
export function draftSummary(
  t: Texts,
  { analysis, accountName, suggestedCategory }: DraftContext,
) {
  const total = formatMoney(t, analysis.amount)
  const lines = [t.kinds[analysis.kind]]
  if (analysis.kind === 'card_statement') {
    lines.push(
      `${analysis.issuer || t.card}${analysis.dueDate ? ` • ${t.dueOn(formatDate(t, analysis.dueDate))}` : ''}`,
      t.statementTotal(analysis.entries.length, total),
    )
    if (accountName) lines.push(t.suggestedAccount(accountName))
    if (analysis.unusualDate) lines.push(t.futureEntries)
    lines.push('', t.askImport)
    return lines.join('\n')
  }

  const title =
    analysis.kind === 'message' ? analysis.description : analysis.counterparty
  if (title) lines.push(title)
  lines.push(t.amountOn(total, formatDate(t, analysis.date)))
  const plan = installmentPlan(t, analysis, analysis.direction)
  if (plan) lines.push(t.installments(plan))
  const details = []
  if (analysis.items.length) details.push(t.items(analysis.items.length))
  // o ramo da empresa só diz algo sobre gastos
  const suggested =
    !analysis.category && analysis.direction === 'expanse'
      ? suggestedCategory
      : null
  details.push(
    t.category(analysis.category || suggested?.name || t.noCategory),
  )
  lines.push(details.join(' • '))
  if (suggested)
    lines.push(suggested.isNew ? t.newCategory : t.suggestedCategory)
  if (accountName) lines.push(t.suggestedAccount(accountName))
  if (analysis.unsupportedInstallments && analysis.direction === 'expanse')
    lines.push(t.tooManyInstallments(analysis.unsupportedInstallments))
  if (analysis.amountFromItems) lines.push(t.amountFromItems)
  if (analysis.unusualDate) lines.push(t.unusualDate)
  lines.push('', analysis.direction === 'income' ? t.askIncome : t.askExpense)
  return lines.join('\n')
}

function listReceiptAccounts(userId: string, kind: string) {
  return prisma.bankAccount.findMany({
    where: {
      userId,
      currency: 'BRL',
      ...(kind === 'card_statement' ? { type: 'CREDIT_CARD' as const } : {}),
    },
    select: { id: true, name: true, institution: true, isDefault: true },
    orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
  })
}

/** A sugestão ajuda a escolher. O lançamento sempre usa a resposta do usuário. */
export async function matchAccount(userId: string, analysis: DocumentAnalysis) {
  const accounts = await listReceiptAccounts(userId, analysis.kind)
  const issuer = accountNameKey(analysis.issuer ?? '')
  const matches = !issuer
    ? []
    : accounts.filter((account) =>
        [account.name, account.institution ?? ''].some((value) => {
          const name = accountNameKey(value)
          return (
            name &&
            (name === issuer || name.includes(issuer) || issuer.includes(name))
          )
        }),
      )
  return matches.length === 1
    ? matches[0]
    : (accounts.find((account) => account.isDefault) ?? null)
}

export async function createDraft(input: {
  userId: string
  from: string
  messageSid: string
  analysis: DocumentAnalysis
  company?: CompanyContext
  requestText?: string
}) {
  const account = await matchAccount(input.userId, input.analysis)
  const context: DraftContext = {
    ...input.company,
    analysis: input.analysis,
    accountId: account?.id ?? null,
    accountName: account?.name ?? null,
    ...(input.requestText && { requestText: input.requestText }),
  }
  // um novo lançamento substitui o que ainda esperava resposta
  const { count: replaced } = await prisma.whatsAppDraft.updateMany({
    where: {
      userId: input.userId,
      status: 'pending',
      messageSid: { not: input.messageSid },
    },
    data: { status: 'cancelled' },
  })
  await closeIncompleteRequests(input.userId)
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
  return { draft, context, replaced: replaced > 0 }
}

function closeIncompleteRequests(userId: string) {
  return prisma.whatsAppDraft.updateMany({
    where: { userId, status: 'incomplete' },
    data: { status: 'cancelled' },
  })
}

/** Guarda um pedido sem valor, à espera da mensagem que o completa. */
export async function saveIncompleteRequest(input: {
  userId: string
  from: string
  messageSid: string
  requestText: string
}) {
  await closeIncompleteRequests(input.userId)
  const status = 'incomplete'
  await prisma.whatsAppDraft.upsert({
    where: { messageSid: input.messageSid },
    create: {
      userId: input.userId,
      from: input.from,
      messageSid: input.messageSid,
      kind: 'message',
      direction: 'expanse',
      status,
      data: { requestText: input.requestText },
      expiresAt: new Date(Date.now() + INCOMPLETE_TTL_MS),
    },
    update: { status },
  })
}

/** Texto do último pedido não registrado, que a próxima mensagem pode mudar. */
export async function findPreviousRequest(userId: string) {
  const draft = await prisma.whatsAppDraft.findFirst({
    where: {
      userId,
      kind: 'message',
      status: { in: ['pending', 'incomplete'] },
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: 'desc' },
  })
  return (draft?.data as { requestText?: string } | null)?.requestText ?? null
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
export async function saveDocument(
  t: Texts,
  userId: string,
  direction: string,
  {
    analysis,
    accountId,
    suggestedCategory,
  }: Pick<DraftContext, 'analysis' | 'accountId' | 'suggestedCategory'>,
  /** `base` começa a impressão digital, que impede lançar duas vezes. */
  {
    base,
    sourceApp,
    receiptUrl,
  }: { base: string; sourceApp: string; receiptUrl?: string },
) {
  return prisma.$transaction(
    async (tx) => {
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
            imageUrls: receiptUrl ? [receiptUrl] : [],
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
                sourceApp,
                receiptUrl,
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
      const type = direction === 'income' ? 'income' : 'expanse'
      // a categoria lida era do outro tipo se o usuário inverteu
      const read = type === analysis.direction ? analysis.category : null
      const suggested = !read && type === 'expanse' ? suggestedCategory : null
      if (suggested?.isNew) {
        const key = { userId, type, name: suggested.name }
        await tx.category.upsert({
          where: { name_userId_type: key },
          create: { ...key, icon: suggested.icon },
          update: {},
        })
      }
      const category = await categoryFor(
        tx,
        userId,
        type,
        read ?? suggested?.name ?? null,
      )
      const description =
        analysis.description ||
        analysis.counterparty ||
        // sem o emoji do começo
        t.kinds[analysis.kind].replace(/^\S+ /, '')
      const count = installmentCount(analysis, type)
      const created = []
      // compra parcelada: um lançamento por mês, como no cadastro pelo app
      for (const parcel of splitInstallments(
        analysis.amount,
        analysis.date,
        count,
      )) {
        const isFirst = parcel.number === 1
        created.push(
          await tx.transaction.create({
            data: {
              userId,
              // a primeira mantém a impressão da mensagem, que evita duplicar
              fingerprint: isFirst ? base : `${base}:parcela-${parcel.number}`,
              amount: parcel.amount,
              date: parcel.date,
              description:
                count > 1
                  ? `${description} (${parcel.number}/${count})`
                  : description,
              type,
              categoryId: category.id,
              categoryIcon: category.icon,
              paymentMethod:
                analysis.kind === 'transfer'
                  ? 'BANK_TRANSFER'
                  : analysis.paidByCard
                    ? 'CARD'
                    : null,
              accountId,
              sourceApp,
              receiptUrl,
              sourceRefId: analysis.cnpj,
              sourceRefLabel: analysis.counterparty,
              // os itens ficam na primeira parcela (compra original)
              ...(isFirst && { items: { create: analysis.items } }),
            },
          }),
        )
      }
      await updateTransactionHistory(tx, userId, created, 1)
      return created.length
    },
    { timeout: 30_000 },
  )
}

export type DraftOutcome =
  | { status: 'none' }
  | { status: 'cancelled' }
  | { status: 'flipped'; summary: string; kind: string; direction: string }
  | { status: 'choose_account'; reply: string }
  | {
      status: 'confirmed'
      created: number
      reply: string
      /** Pergunta sobre cadastrar a empresa no catálogo, se couber. */
      companyOffer: string | null
    }

/** Aplica a resposta do usuário ao rascunho pendente mais recente. */
export async function applyDraftAction(
  t: Texts,
  userId: string,
  draft: WhatsAppDraft,
  action: ButtonAction | null,
  accountReply: string | undefined,
  inboundSid: string,
): Promise<DraftOutcome> {
  let context = draft.data as unknown as DraftContext
  const pendingVersion = {
    id: draft.id,
    status: 'pending',
    updatedAt: draft.updatedAt,
  }

  if (action === 'cancel') {
    const result = await prisma.whatsAppDraft.updateMany({
      where: pendingVersion,
      data: { status: 'cancelled' },
    })
    return result.count ? { status: 'cancelled' } : { status: 'none' }
  }

  if (context.accountChoices) {
    if (context.accountPromptSid === inboundSid || context.accountNavigationSid === inboundSid) {
      return { status: 'choose_account', reply: accountPrompt(t, context) }
    }
    const reply = readAccountReply(t, context.accountChoices, accountReply)
    if (!reply)
      return { status: 'choose_account', reply: accountPrompt(t, context) }
    if ('page' in reply) {
      const lastPage = Math.max(
        0,
        Math.ceil(context.accountChoices.length / accountPageSize) - 1,
      )
      const page = Math.max(
        0,
        Math.min(lastPage, (context.accountPage ?? 0) + reply.page),
      )
      const next = { ...context, accountPage: page, accountNavigationSid: inboundSid }
      const result = await prisma.whatsAppDraft.updateMany({
        where: pendingVersion,
        data: { data: next as unknown as Prisma.InputJsonValue },
      })
      return result.count
        ? { status: 'choose_account', reply: accountPrompt(t, next) }
        : { status: 'none' }
    }
    if (!reply.account) {
      context = { ...context, accountId: null, accountName: null }
    } else {
      const owned = await prisma.bankAccount.findFirst({
        where: {
          id: reply.account.id,
          userId,
          currency: 'BRL',
          ...(draft.kind === 'card_statement'
            ? { type: 'CREDIT_CARD' as const }
            : {}),
        },
        select: { id: true, name: true },
      })
      if (!owned)
        return {
          status: 'choose_account',
          reply: `${t.accountUnavailable}\n\n${accountPrompt(t, context)}`,
        }
      context = { ...context, accountId: owned.id, accountName: owned.name }
    }
  } else if (action === 'flip' && draft.kind !== 'card_statement') {
    const direction = draft.direction === 'income' ? 'expanse' : 'income'
    const analysis: DocumentAnalysis = {
      ...context.analysis,
      direction,
      category: null,
    }
    // lido como entrada: a empresa e o ramo ainda não foram consultados
    let company: CompanyContext = {}
    if (direction === 'expanse' && !context.company) {
      try {
        company = await companyContextFor(userId, analysis)
      } catch {
        console.error('Falha ao identificar a empresa do comprovante')
      }
    }
    const next: DraftContext = { ...context, ...company, analysis }
    const result = await prisma.whatsAppDraft.updateMany({
      where: pendingVersion,
      data: { direction, data: next as unknown as Prisma.InputJsonValue },
    })
    if (!result.count) return { status: 'none' }
    return {
      status: 'flipped',
      summary: draftSummary(t, next),
      kind: draft.kind,
      direction,
    }
  } else if (action === 'confirm') {
    const accounts = await listReceiptAccounts(userId, draft.kind)
    if (accounts.length) {
      const next: DraftContext = {
        ...context,
        accountChoices: accounts.map(({ id, name }) => ({ id, name })),
        accountPage: 0,
        accountPromptSid: inboundSid,
      }
      const result = await prisma.whatsAppDraft.updateMany({
        where: pendingVersion,
        data: { data: next as unknown as Prisma.InputJsonValue },
      })
      return result.count
        ? { status: 'choose_account', reply: accountPrompt(t, next) }
        : { status: 'none' }
    }
    context = { ...context, accountId: null, accountName: null }
  } else {
    return { status: 'none' }
  }

  // só um clique confirma: o rascunho sai de "pending" antes de gravar
  const { count } = await prisma.whatsAppDraft.updateMany({
    where: pendingVersion,
    data: {
      status: 'confirmed',
      data: context as unknown as Prisma.InputJsonValue,
    },
  })
  if (count === 0) return { status: 'none' }
  let created: number
  try {
    created = await saveDocument(t, userId, draft.direction, context, {
      base: `whatsapp:${draft.messageSid}`,
      sourceApp: 'whatsapp',
    })
  } catch (error) {
    await prisma.whatsAppDraft.update({
      where: { id: draft.id },
      data: { status: 'pending', data: draft.data as Prisma.InputJsonValue },
    })
    throw error
  }

  const { analysis } = context
  const total = formatMoney(t, analysis.amount)
  const plan = installmentPlan(t, analysis, draft.direction)
  const saved = draft.direction === 'income' ? t.incomeSaved : t.expenseSaved
  const reply =
    analysis.kind === 'card_statement'
      ? t.statementImported(created, total)
      : saved(
          plan ? t.amountInInstallments(total, plan) : total,
          formatDate(t, analysis.date),
        )
  if (
    created &&
    (draft.direction === 'expanse' || analysis.kind === 'card_statement')
  ) {
    await notifyBudgetAfterExpense(userId, { enqueueOnly: true })
    await requestPriceSync(userId)
  }
  if (created && draft.kind !== 'message') {
    try {
      await inngest.send({
        id: `receipt-photo-${draft.messageSid}`,
        name: 'app/whatsapp.receipt.confirmed',
        data: { userId, messageSid: draft.messageSid },
      })
    } catch {
      // o lançamento já foi salvo, e a foto ainda é buscada quando pedirem
      console.error('Falha ao pedir para guardar a foto do comprovante')
    }
  }
  let companyOffer: string | null = null
  if (created && draft.direction === 'expanse') {
    try {
      companyOffer = await offerCompany(t, userId, context)
    } catch {
      // o gasto já foi salvo: a oferta não pode transformar isso em erro
      console.error('Falha ao oferecer o cadastro da empresa')
    }
  }
  return {
    status: 'confirmed',
    companyOffer,
    created,
    reply: `${reply}\n${t.account(context.accountName || t.noAccount)}`,
  }
}
