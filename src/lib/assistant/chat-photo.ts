import 'server-only'
import { prisma } from '@/lib/prisma'
import { uploadReceiptPhoto } from '@/lib/receipt-photo-store'
import { receiptPhotoAt } from '@/lib/receipt-photos'
import { companyContextFor } from '@/lib/whatsapp-assistant/company'
import type {
  DocumentAnalysis,
  UnreadableReason,
} from '@/lib/whatsapp-assistant/document'
import { matchAccount } from '@/lib/whatsapp-assistant/drafts'
import { readDocumentFor } from '@/lib/whatsapp-assistant/read'
import type { DocumentContext } from './document-view'

// a leitura usa a versão JPG do Cloudinary, então HEIC também serve
export const chatPhotoTypes = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
])

export type DocumentDraftInput = {
  direction: string
  photoUrl: string
  data: DocumentContext
}

/** O extrator lê documentos em reais: não grava BRL numa conta em outra moeda. */
export async function readsDocuments(userId: string) {
  const settings = await prisma.userSettings.findUnique({
    where: { userId },
    select: { currency: true },
  })
  return (settings?.currency ?? 'BRL') === 'BRL'
}

export const storeChatPhoto = async (photo: File) =>
  uploadReceiptPhoto(Buffer.from(await photo.arrayBuffer()))

/** Lê a foto como no WhatsApp. O resultado espera o toque da pessoa. */
export async function readChatPhoto(
  userId: string,
  photoUrl: string,
): Promise<
  | { ok: true; analysis: DocumentAnalysis; draft: DocumentDraftInput }
  | { ok: false; reason: UnreadableReason }
> {
  const read = (effort: 'low' | 'medium') =>
    readDocumentFor(userId, receiptPhotoAt(photoUrl, 2400), effort, 'receipt')
  const first = await read('low')
  let reading = first
  // não leu, ou a data parece errada: tenta de novo com mais atenção
  if (!first.ok || first.analysis.unusualDate) {
    try {
      const second = await read('medium')
      if (second.ok || !first.ok) reading = second
    } catch (error) {
      if (!first.ok) throw error
    }
  }
  if (!reading.ok) return reading

  const { analysis } = reading
  const [account, company] = await Promise.all([
    matchAccount(userId, analysis),
    // só enriquece: se falhar, segue sem a sugestão de categoria
    companyContextFor(userId, analysis).catch(() => {
      console.error('Falha ao identificar a empresa do comprovante')
      return { suggestedCategory: null }
    }),
  ])
  return {
    ok: true,
    analysis,
    draft: {
      direction: analysis.direction,
      photoUrl,
      data: {
        analysis,
        accountId: account?.id ?? null,
        suggestedCategory: company.suggestedCategory ?? null,
      },
    },
  }
}
