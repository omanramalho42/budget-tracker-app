'use client'

import { useTranslations } from 'next-intl'

import { prepareUploads } from '@/lib/compress-image'
import { pdfToPhotos } from '@/lib/pdf-reader'
import type { ProofKind } from '@/schema/wish'

import { AddWishProof } from '../../_actions/wishes'

export const PROOF_FILES = 'image/*,application/pdf'
// a DANFE cabe em uma ou duas páginas
const MAX_PAGES = 2

/** Reduz a foto antes de enviar. Lança erro se não couber no limite. */
export function usePhotoReducer() {
  const t = useTranslations('Uploads')
  return async (file: File) => {
    const prepared = await prepareUploads([file], t)
    if ('error' in prepared) throw new Error(prepared.error)
    return prepared.files[0]
  }
}

/** Guarda a nota ou o recibo, em foto ou PDF. Uma foto por envio. */
export function useProofUpload() {
  const t = useTranslations('PdfReader')
  const reduce = usePhotoReducer()
  return async (id: string, kind: ProofKind, file: File) => {
    const photos =
      file.type === 'application/pdf'
        ? await pdfToPhotos(file, t, MAX_PAGES)
        : [file]
    for (const photo of photos) {
      const form = new FormData()
      form.append('id', id)
      form.append('kind', kind)
      form.append('photo', await reduce(photo))
      await AddWishProof(form)
    }
  }
}
