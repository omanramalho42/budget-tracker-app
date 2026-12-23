import 'server-only'
import type { Prisma, WhatsAppDraft } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { updateTransactionHistory } from '@/lib/update-transaction-history'
import {
  installmentCount,
  splitInstallments,
  type DocumentAnalysis,
} from './document'
import type { ButtonAction } from './templates'
import {
  companyContextFor,
  offerCompany,
  type CompanyContext,
} from './company'
import { notifyBudgetAfterExpense } from '@/lib/budget-after-write'
import { requestPriceSync } from '@/lib/shared-prices'

export const DRAFT_TTL_MS = 24 * 60 * 60 * 1000
// tempo para completar um pedido que veio sem o valor
const INCOMPLETE_TTL_MS = 15 * 60 * 1000

const kindLabels: Record<DocumentAnalysis['kind'], string> = {
  receipt: '🧾 Cupom fiscal',
  invoice: '📄 Nota fiscal',
  card_statement: '💳 Fatura do cartão',
  transfer: '💸 Comprovante de transferência',
  message: '📝 Novo lançamento',
}

const brl = (value: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(
    value,
  )
/** " em 2x de R$ 84,95", ou vazio se for à vista. */
function installmentsText(analysis: DocumentAnalysis, direction: string) {
  const count = installmentCount(analysis, direction)
  if (count === 1) return ''
  const [first, second] = splitInstallments(
    analysis.amount,
    analysis.date,
    count,
  )
  return first.amount === second.amount
    ? ` em ${count}x de ${brl(first.amount)}`
    : ` em ${count}x (1ª de ${brl(first.amount)}, demais de ${brl(second.amount)})`
}
const brDate = (iso: string) => iso.split('-').reverse().join('/')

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

function accountPrompt(context: DraftContext) {
  const choices = context.accountChoices ?? []
  const page = context.accountPage ?? 0
  const start = page * accountPageSize
  const list = choices.slice(start, start + accountPageSize)
  return [
    'Em qual conta devo registrar o lançamento? Responda com o número ou o nome da conta.',
    ...list.map(
      (account, index) =>
        `${start + index + 1}. ${account.name.slice(0, 65)}${account.id === context.accountId ? ' (sugerida)' : ''}`,
    ),
    '0. Salvar sem vincular a uma conta',
    ...(start > 0 ? ['Responda “voltar” para ver as contas anteriores.'] : []),
    ...(start + list.length < choices.length
      ? ['Responda “mais” para ver outras contas.']
      : []),
    'Para descartar, responda “cancelar”.',
  ].join('\n')
}

/** Texto curto que vai no corpo da mensagem com os botões. */
export function draftSummary({
  analysis,
  accountName,
  suggestedCategory,
}: DraftContext) {
  const lines = [kindLabels[analysis.kind]]
  if (analysis.kind === 'card_statement') {
    lines.push(
      `${analysis.issuer || 'Cartão'}${analysis.dueDate ? ` • vence ${brDate(analysis.dueDate)}` : ''}`,
      `${analysis.entries.length} lançamentos • total ${brl(analysis.amount)}`,
    )
    if (accountName) lines.push(`Conta sugerida: ${accountName}`)
    if (analysis.unusualDate)
      lines.push('⚠️ Há compras com data futura. Se estiver errado, cancele.')
    lines.push('', 'Importo todos os lançamentos como gastos?')
    return lines.join('\n')
  }

  const title =
    analysis.kind === 'message' ? analysis.description : analysis.counterparty
  if (title) lines.push(title)
  lines.push(`${brl(analysis.amount)} em ${brDate(analysis.date)}`)
  const installments = installmentsText(analysis, analysis.direction)
  if (installments) lines.push(`Parcelado${installments}`)
  const details = []
  if (analysis.items.length)
    details.push(
      `${analysis.items.length} ${analysis.items.length === 1 ? 'item' : 'itens'}`,
    )
  // o ramo da empresa só diz algo sobre gastos
  const suggested =
    !analysis.category && analysis.direction === 'expanse'
      ? suggestedCategory
      : null
  details.push(
    `Categoria: ${analysis.category || suggested?.name || 'Sem categoria'}`,
  )
  lines.push(details.join(' • '))
  if (suggested)
    lines.push(
      suggested.isNew
        ? '💡 Categoria nova, sugerida pelo ramo da empresa. Ela é criada se você confirmar.'
        : '💡 Categoria sugerida pelo ramo da empresa.',
    )
  if (accountName) lines.push(`Conta sugerida: ${accountName}`)
  if (analysis.unsupportedInstallments && analysis.direction === 'expanse')
    lines.push(
      `⚠️ Li ${analysis.unsupportedInstallments} parcelas, acima do limite. Vou registrar o total à vista.`,
    )
  if (analysis.amountFromItems)
    lines.push(
      '⚠️ O total não estava legível: somei os itens. Confira o valor.',
    )
  if (analysis.unusualDate)
    lines.push('⚠️ Essa data parece incomum. Se estiver errada, cancele.')
  lines.push(
    '',
    analysis.direction === 'income'
      ? 'Entendi como uma *entrada*. Confirma?'
      : 'Entendi como um *gasto*. Confirma?',
  )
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
async function persist(
  userId: string,
  draft: { messageSid: string; direction: string },
  { analysis, accountId, suggestedCategory }: DraftContext,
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
        kindLabels[analysis.kind].slice(3)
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
              sourceApp: 'whatsapp',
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
      return { status: 'choose_account', reply: accountPrompt(context) }
    }
    const reply = accountNameKey(accountReply ?? '')
    if (reply === 'mais' || reply === 'voltar') {
      const lastPage = Math.max(
        0,
        Math.ceil(context.accountChoices.length / accountPageSize) - 1,
      )
      const page = Math.max(
        0,
        Math.min(
          lastPage,
          (context.accountPage ?? 0) + (reply === 'mais' ? 1 : -1),
        ),
      )
      const next = { ...context, accountPage: page, accountNavigationSid: inboundSid }
      const result = await prisma.whatsAppDraft.updateMany({
        where: pendingVersion,
        data: { data: next as unknown as Prisma.InputJsonValue },
      })
      return result.count
        ? { status: 'choose_account', reply: accountPrompt(next) }
        : { status: 'none' }
    }
    const choices = context.accountChoices
    const named = choices.filter(
      (account) => accountNameKey(account.name) === reply,
    )
    const picked = /^\d+$/.test(reply)
      ? choices[Number(reply) - 1]
      : named.length === 1
        ? named[0]
        : undefined
    if (reply === '0' || reply === 'sem conta') {
      context = { ...context, accountId: null, accountName: null }
    } else {
      if (!picked)
        return { status: 'choose_account', reply: accountPrompt(context) }
      const owned = await prisma.bankAccount.findFirst({
        where: {
          id: picked.id,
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
          reply:
            'Essa conta está indisponível. Escolha outra opção.\n\n' +
            accountPrompt(context),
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
      summary: draftSummary(next),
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
        ? { status: 'choose_account', reply: accountPrompt(next) }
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
    created = await persist(userId, draft, context)
  } catch (error) {
    await prisma.whatsAppDraft.update({
      where: { id: draft.id },
      data: { status: 'pending', data: draft.data as Prisma.InputJsonValue },
    })
    throw error
  }

  const { analysis } = context
  const reply =
    analysis.kind === 'card_statement'
      ? `✅ Importei ${created} lançamentos da fatura (${brl(analysis.amount)}). Já aparecem no app.`
      : `✅ ${draft.direction === 'income' ? 'Entrada' : 'Gasto'} de ${brl(analysis.amount)}${installmentsText(analysis, draft.direction)} registrado em ${brDate(analysis.date)}. Já aparece no app.`
  if (
    created &&
    (draft.direction === 'expanse' || analysis.kind === 'card_statement')
  ) {
    await notifyBudgetAfterExpense(userId, { enqueueOnly: true })
    await requestPriceSync(userId)
  }
  let companyOffer: string | null = null
  if (created && draft.direction === 'expanse') {
    try {
      companyOffer = await offerCompany(userId, context)
    } catch {
      // o gasto já foi salvo: a oferta não pode transformar isso em erro
      console.error('Falha ao oferecer o cadastro da empresa')
    }
  }
  return {
    status: 'confirmed',
    companyOffer,
    created,
    reply: `${reply}\nConta: ${context.accountName || 'sem vínculo'}.`,
  }
}
