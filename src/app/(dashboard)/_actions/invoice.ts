/* eslint-disable @typescript-eslint/no-explicit-any */
'use server'

import { createHash } from 'crypto'

import OpenAI from 'openai'
import { redirect } from 'next/navigation'
import { addDays, addMonths, subDays } from 'date-fns'

import { currentUser } from '@clerk/nextjs/server'

import { prisma } from '@/lib/prisma'
import { cloudinary } from '@/lib/cloudinary.config'

import { MAX_UPLOAD_BYTES, formatBytes } from '@/lib/compress-image'
import {
  MAX_INVOICE_IMAGES,
  MAX_INVOICE_TEXT_CHARS,
} from '@/lib/invoice-limits'
import { ImportInvoiceSchema, ImportInvoiceSchemaType } from '@/schema/invoice'

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY!,
})

// Erros que o usuário precisa ver. Em produção o Next.js troca a mensagem de
// erros lançados por Server Actions por uma genérica, então eles voltam como
// valor ({ ok: false, error }) em vez de exceção.
class InvoiceError extends Error {}

export type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string }

async function asResult<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await fn() }
  } catch (error) {
    if (error instanceof InvoiceError)
      return { ok: false, error: error.message }
    throw error
  }
}

const MAX_PDF_PAGES = 20

async function getUserDb() {
  const user = await currentUser()
  if (!user) {
    redirect('/sign-in')
  }

  const userDb = await prisma.user.findFirst({
    where: { clerkUserId: user.id },
  })

  if (!userDb) throw new Error('User not found')

  return userDb
}

// Sobe a fatura (imagem ou PDF) para o Cloudinary e devolve uma URL de imagem
// por página, que é o formato que a IA consegue ler.
async function uploadInvoiceFile(file: File): Promise<string[]> {
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new InvoiceError(
      `"${file.name}" tem ${formatBytes(file.size)}; o limite por arquivo é ${formatBytes(MAX_UPLOAD_BYTES)}.`,
    )
  }

  const buffer = Buffer.from(await file.arrayBuffer())
  const isPdf = file.type === 'application/pdf'

  const result = await new Promise<{
    secure_url: string
    public_id: string
    pages?: number
  }>((resolve, reject) => {
    cloudinary.uploader
      .upload_stream(
        {
          folder: 'invoices',
          // PDFs entram como "image" para o Cloudinary gerar uma imagem por página
          resource_type: 'image',
        },
        (error, result) => {
          if (error || !result) {
            // o Cloudinary rejeita com um objeto simples, não um Error
            console.error('Cloudinary upload error:', error)
            return reject(
              new InvoiceError(
                `Não foi possível enviar "${file.name}": ${error?.message || 'erro no upload'}`,
              ),
            )
          }
          resolve(result as any)
        },
      )
      .end(buffer)
  })

  if (!isPdf) return [result.secure_url]

  const pages = result.pages || 1

  // melhor recusar do que importar uma fatura pela metade
  if (pages > MAX_PDF_PAGES) {
    throw new InvoiceError(
      `O PDF tem ${pages} páginas. Envie no máximo ${MAX_PDF_PAGES} (só as páginas com os lançamentos).`,
    )
  }

  return Array.from({ length: pages }, (_, index) =>
    cloudinary.url(result.public_id, {
      secure: true,
      page: index + 1,
      format: 'jpg',
      resource_type: 'image',
    }),
  )
}

function normalizeDescription(description: string) {
  return description
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\d+\s*\/\s*\d+/g, ' ') // remove "03/10" da descrição
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function parseDate(value?: string | null): Date | null {
  if (!value) return null
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value)
  if (!match) return null
  const [, y, m, d] = match.map(Number)
  const date = new Date(Date.UTC(y, m - 1, d, 12))
  // Date.UTC aceita 31/02 e vira 03/03: rejeita datas que não existem
  if (
    isNaN(date.getTime()) ||
    date.getUTCFullYear() !== y ||
    date.getUTCMonth() !== m - 1 ||
    date.getUTCDate() !== d
  ) {
    return null
  }
  return date
}

// Data em que a despesa pesa no orçamento: para compras parceladas, a parcela
// N/M cai N-1 meses depois da data da compra.
function effectiveDate(purchaseDate: Date, installmentCurrent?: number | null) {
  if (installmentCurrent && installmentCurrent > 1) {
    return addMonths(purchaseDate, installmentCurrent - 1)
  }
  return purchaseDate
}

// Impressão digital estável de uma linha da fatura. Ela é a mesma quando a
// mesma fatura (ou uma fatura que se sobrepõe) é importada de novo, e muda a
// cada parcela, então a parcela 4/10 do mês seguinte não é tratada como duplicada.
function buildFingerprint(entry: {
  accountId: string | null
  date: string
  description: string
  amount: number
  installmentCurrent?: number | null
  installmentTotal?: number | null
  occurrence: number
}) {
  const key = [
    'card-invoice',
    // o mesmo lançamento em cartões diferentes são compras diferentes
    entry.accountId || 'no-account',
    entry.date.slice(0, 10),
    normalizeDescription(entry.description),
    entry.amount.toFixed(2),
    `${entry.installmentCurrent || 1}/${entry.installmentTotal || 1}`,
    entry.occurrence,
  ].join('|')

  return createHash('sha256').update(key).digest('hex')
}

export type ExtractedInvoiceEntry = {
  date: string
  description: string
  amount: number
  kind: 'purchase' | 'subscription' | 'fee' | 'refund'
  isRecurring: boolean
  installmentCurrent: number | null
  installmentTotal: number | null
  suggestedCategory: string | null
  fingerprint: string
  occurrence: number
  // já importada numa extração anterior (mesma impressão digital)
  alreadyImported: boolean
  // existe uma despesa parecida (mesmo valor, data próxima): criada à mão ou
  // importada de outra fatura com descrição um pouco diferente
  possibleDuplicate: { id: string; description: string; date: string } | null
}

export type ExtractInvoiceResult = {
  // conta usada na extração: a importação precisa usar a mesma, porque ela
  // faz parte da impressão digital
  accountId: string | null
  issuer: string | null
  dueDate: string | null
  totalAmount: number | null
  imageUrls: string[]
  entries: ExtractedInvoiceEntry[]
}

const INVOICE_PROMPT = (categories: string[]) => `
Você é um extrator de faturas mensais de cartão de crédito brasileiras.
Leia TODAS as páginas enviadas (imagens e/ou texto extraído do PDF) e retorne APENAS um JSON válido no formato:
{
  "issuer": string | null,          // banco/emissor do cartão (ex.: "Nubank", "Bradesco")
  "dueDate": "YYYY-MM-DD" | null,   // vencimento da fatura
  "totalAmount": number | null,     // valor total da fatura
  "entries": [
    {
      "date": "YYYY-MM-DD",         // data da compra exatamente como aparece no lançamento
      "description": string,        // nome do estabelecimento, sem o "03/10" da parcela
      "amount": number,             // valor do lançamento nesta fatura (positivo)
      "kind": "purchase" | "subscription" | "fee" | "refund",
      "installmentCurrent": number | null, // ex.: 3 em "03/10"
      "installmentTotal": number | null,   // ex.: 10 em "03/10"
      "suggestedCategory": string | null
    }
  ]
}
Regras:
- Liste CADA lançamento individualmente, inclusive de cartões adicionais, na ordem da fatura.
- NÃO inclua o pagamento da fatura anterior, saldo anterior, créditos de pagamento nem totais/subtotais.
- "subscription" = cobranças recorrentes/assinaturas (streaming, academia, apps, seguros, planos).
- "fee" = juros, IOF, anuidade, tarifas. "refund" = estornos e créditos (valor positivo).
- Se o ano não aparecer na data, deduza pelo vencimento da fatura (compras de meses anteriores ao vencimento).
- Use ponto como separador decimal.
- "suggestedCategory" deve ser exatamente um destes nomes, ou null se nenhum servir: ${
  categories.length
    ? categories.map((c) => `"${c}"`).join(', ')
    : '(nenhuma categoria cadastrada)'
}.
`

export async function extractCardInvoice(formData: FormData) {
  return asResult(() => extractCardInvoiceImpl(formData))
}

async function extractCardInvoiceImpl(
  formData: FormData,
): Promise<ExtractInvoiceResult> {
  const userDb = await getUserDb()

  const files = formData
    .getAll('files')
    .filter((f): f is File => f instanceof File && f.size > 0)

  const texts = formData
    .getAll('texts')
    .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
  const pdfText = texts.join('\n\n')

  // nada é cortado em silêncio: acima dos limites, a fatura vai em partes
  if (files.length > MAX_INVOICE_IMAGES) {
    throw new InvoiceError(
      `Envie no máximo ${MAX_INVOICE_IMAGES} imagens/páginas por vez.`,
    )
  }
  if (pdfText.length > MAX_INVOICE_TEXT_CHARS) {
    throw new InvoiceError(
      'O texto da fatura é grande demais para uma análise. Envie em partes.',
    )
  }

  if (files.length === 0 && !pdfText) {
    throw new InvoiceError('Nenhum arquivo enviado')
  }

  const accountId = (formData.get('accountId') as string) || null

  // 1. Upload
  // allSettled: se um arquivo falhar, os outros não viram "unhandledRejection"
  const uploads = await Promise.allSettled(files.map(uploadInvoiceFile))
  const failed = uploads.find(
    (u): u is PromiseRejectedResult => u.status === 'rejected',
  )
  if (failed) throw failed.reason
  const imageUrls = uploads
    .map((u) => (u.status === 'fulfilled' ? u.value : []))
    .flat()

  // 2. Categorias de despesa do usuário para a IA sugerir
  const categories = await prisma.category.findMany({
    where: { userId: userDb.id, type: 'expanse' },
    select: { name: true },
    orderBy: { name: 'asc' },
  })
  const categoryNames = categories.map((c) => c.name)

  // 3. IA
  const response = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [
      { role: 'system', content: INVOICE_PROMPT(categoryNames) },
      {
        role: 'user',
        content: [
          {
            type: 'text',
            text: 'Extraia todos os lançamentos desta fatura de cartão:',
          },
          ...(pdfText
            ? [
                {
                  type: 'text' as const,
                  text: `Texto extraído do PDF da fatura (cada linha mantém data, descrição e valor juntos):\n\n${pdfText}`,
                },
              ]
            : []),
          ...imageUrls.map((url) => ({
            type: 'image_url' as const,
            image_url: { url },
          })),
        ],
      },
    ],
    response_format: { type: 'json_object' },
  })

  let parsed: any = {}
  try {
    parsed = JSON.parse(response.choices[0].message.content || '{}')
  } catch (error) {
    console.error(
      'extractCardInvoice RAW:',
      response.choices[0].message.content,
    )
    throw new InvoiceError('Não foi possível ler a fatura')
  }

  const rawEntries: any[] = Array.isArray(parsed.entries) ? parsed.entries : []

  // 4. Normaliza e gera a impressão digital de cada lançamento
  const occurrences = new Map<string, number>()

  const normalized = rawEntries
    .map((raw) => {
      const date = parseDate(raw?.date)
      const amount = Math.abs(Number(raw?.amount))
      const description = String(raw?.description || '').trim()
      if (!date || !description || !Number.isFinite(amount) || amount <= 0) {
        return null
      }

      const kind: ExtractedInvoiceEntry['kind'] = [
        'purchase',
        'subscription',
        'fee',
        'refund',
      ].includes(raw?.kind)
        ? raw.kind
        : 'purchase'

      const installmentCurrent = Number(raw?.installmentCurrent) || null
      const installmentTotal = Number(raw?.installmentTotal) || null

      const suggested =
        typeof raw?.suggestedCategory === 'string' &&
        categoryNames.includes(raw.suggestedCategory)
          ? raw.suggestedCategory
          : null

      return {
        date: date.toISOString().slice(0, 10),
        description,
        amount: Math.round(amount * 100) / 100,
        kind,
        isRecurring: kind === 'subscription',
        installmentCurrent,
        installmentTotal,
        suggestedCategory: suggested,
      }
    })
    .filter((e): e is NonNullable<typeof e> => e !== null)
    .map((entry) => {
      // lançamentos idênticos na mesma fatura (ex.: dois cafés iguais no mesmo dia)
      const baseKey = `${entry.date}|${normalizeDescription(entry.description)}|${entry.amount}|${entry.installmentCurrent}`
      const occurrence = (occurrences.get(baseKey) || 0) + 1
      occurrences.set(baseKey, occurrence)

      return {
        ...entry,
        occurrence,
        fingerprint: buildFingerprint({ ...entry, accountId, occurrence }),
      }
    })

  // 5. Detecta duplicadas
  const fingerprints = normalized.map((e) => e.fingerprint)
  const imported = await prisma.transaction.findMany({
    where: { userId: userDb.id, fingerprint: { in: fingerprints } },
    select: { fingerprint: true },
  })
  const importedSet = new Set(imported.map((t) => t.fingerprint))

  const dates = normalized.map((e) =>
    effectiveDate(parseDate(e.date)!, e.installmentCurrent),
  )
  const candidates =
    dates.length > 0
      ? await prisma.transaction.findMany({
          where: {
            userId: userDb.id,
            type: 'expanse',
            ...(accountId && { OR: [{ accountId }, { accountId: null }] }),
            date: {
              gte: subDays(
                new Date(Math.min(...dates.map((d) => d.getTime()))),
                3,
              ),
              lte: addDays(
                new Date(Math.max(...dates.map((d) => d.getTime()))),
                3,
              ),
            },
          },
          select: {
            id: true,
            amount: true,
            date: true,
            description: true,
            fingerprint: true,
          },
        })
      : []

  // despesas que já batem por impressão digital não contam como "parecidas"
  const usedCandidates = new Set<string>(
    candidates
      .filter((c) => c.fingerprint && importedSet.has(c.fingerprint))
      .map((c) => c.id),
  )

  const entries: ExtractedInvoiceEntry[] = normalized.map((entry, index) => {
    const date = dates[index]
    const alreadyImported = importedSet.has(entry.fingerprint)
    const match =
      !alreadyImported &&
      candidates.find(
        (c) =>
          !usedCandidates.has(c.id) &&
          Math.abs(c.amount - entry.amount) < 0.01 &&
          Math.abs(c.date.getTime() - date.getTime()) <=
            3 * 24 * 60 * 60 * 1000,
      )
    if (match) usedCandidates.add(match.id)

    return {
      ...entry,
      alreadyImported,
      possibleDuplicate: match
        ? {
            id: match.id,
            description: match.description,
            date: match.date.toISOString().slice(0, 10),
          }
        : null,
    }
  })

  return {
    accountId,
    issuer: typeof parsed.issuer === 'string' ? parsed.issuer : null,
    dueDate: parseDate(parsed.dueDate)?.toISOString().slice(0, 10) || null,
    totalAmount: Number(parsed.totalAmount) || null,
    imageUrls,
    entries,
  }
}

export async function importCardInvoice(form: ImportInvoiceSchemaType) {
  return asResult(() => importCardInvoiceImpl(form))
}

async function importCardInvoiceImpl(form: ImportInvoiceSchemaType) {
  const parsedBody = ImportInvoiceSchema.safeParse(form)
  if (!parsedBody.success) throw new InvoiceError(parsedBody.error.message)

  const userDb = await getUserDb()

  const { accountId, issuer, dueDate, totalAmount, imageUrls, entries } =
    parsedBody.data

  if (accountId) {
    const account = await prisma.bankAccount.findFirst({
      where: { id: accountId, userId: userDb.id },
    })
    if (!account) throw new InvoiceError('Conta não encontrada')
  }

  // a impressão digital é recalculada aqui, amarrada à conta informada, em vez
  // de confiar no valor vindo do navegador
  const withFingerprint = entries.map((entry) => ({
    ...entry,
    fingerprint: buildFingerprint({
      accountId: accountId || null,
      date: entry.date,
      description: entry.description,
      amount: entry.amount,
      installmentCurrent: entry.installmentCurrent,
      installmentTotal: entry.installmentTotal,
      occurrence: entry.occurrence,
    }),
  }))

  const categories = await prisma.category.findMany({
    where: { userId: userDb.id, type: 'expanse' },
  })

  // Confere de novo no servidor: nada que já foi importado entra outra vez
  const already = await prisma.transaction.findMany({
    where: {
      userId: userDb.id,
      fingerprint: { in: withFingerprint.map((e) => e.fingerprint) },
    },
    select: { fingerprint: true },
  })
  const alreadySet = new Set(already.map((t) => t.fingerprint))

  const seen = new Set<string>()
  const toCreate = withFingerprint.filter((entry) => {
    if (alreadySet.has(entry.fingerprint) || seen.has(entry.fingerprint)) {
      return false
    }
    seen.add(entry.fingerprint)
    return true
  })

  if (toCreate.length === 0) {
    return { created: 0, skipped: entries.length }
  }

  const rows = toCreate.map((entry) => {
    const category = categories.find((c) => c.name === entry.category)
    if (!category)
      throw new InvoiceError(`Categoria não encontrada: ${entry.category}`)

    const purchaseDate = parseDate(entry.date)
    if (!purchaseDate) throw new InvoiceError(`Data inválida: ${entry.date}`)

    const date = effectiveDate(purchaseDate, entry.installmentCurrent)
    const installmentLabel =
      entry.installmentCurrent && entry.installmentTotal
        ? ` (${entry.installmentCurrent}/${entry.installmentTotal})`
        : ''

    return {
      entry,
      category,
      date,
      description: `${entry.description}${installmentLabel}`,
    }
  })

  const result = await prisma.$transaction(
    async (tx) => {
      const invoice = await tx.invoiceImport.create({
        data: {
          userId: userDb.id,
          accountId: accountId || null,
          issuer: issuer || null,
          dueDate: parseDate(dueDate),
          totalAmount: totalAmount ?? null,
          imageUrls,
        },
      })

      for (const { entry, category, date, description } of rows) {
        await tx.transaction.create({
          data: {
            userId: userDb.id,
            amount: entry.amount,
            date,
            description,
            type: 'expanse',
            receiptUrl: imageUrls[0] || null,
            categoryIcon: category.icon,
            categoryId: category.id,
            // assinaturas ficam marcadas como recorrentes, mas cada mês entra
            // pela própria fatura, sem gerar lançamentos futuros
            isRecurring: entry.isRecurring,
            recurrenceInterval: entry.isRecurring ? 'MONTHLY' : null,
            nextRecurringDate: null,
            paymentMethod: 'CARD',
            accountId: accountId || null,
            invoiceImportId: invoice.id,
            fingerprint: entry.fingerprint,
            sourceRefLabel: issuer || null,
          },
        })

        const day = date.getUTCDate()
        const month = date.getUTCMonth()
        const year = date.getUTCFullYear()

        await tx.monthHistory.upsert({
          where: {
            day_month_year_userId: { userId: userDb.id, day, month, year },
          },
          create: {
            userId: userDb.id,
            day,
            month,
            year,
            expanse: entry.amount,
            income: 0,
          },
          update: { expanse: { increment: entry.amount } },
        })

        await tx.yearHistory.upsert({
          where: { month_year_userId: { userId: userDb.id, month, year } },
          create: {
            userId: userDb.id,
            month,
            year,
            expanse: entry.amount,
            income: 0,
          },
          update: { expanse: { increment: entry.amount } },
        })
      }

      return invoice
    },
    { timeout: 60_000 },
  )

  return {
    invoiceId: result.id,
    created: rows.length,
    skipped: entries.length - rows.length,
  }
}
