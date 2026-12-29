'use client'

import type { Translate } from '@/i18n/types'

// Lê PDFs no navegador com pdf.js, para não enviar arquivos enormes ao servidor.
// Páginas digitais (a maioria) têm texto: extraímos só o texto, que tem poucos
// KB mesmo quando o PDF tem dezenas de MB por causa de imagens e fontes.
// Páginas escaneadas (sem texto) viram imagens JPEG leves, uma por página.
// Um mesmo PDF pode misturar os dois tipos.

export const MAX_PDF_PAGES = 20
// abaixo disso a página é tratada como escaneada (só imagem)
const MIN_PAGE_TEXT_CHARS = 40
const RENDER_MAX_DIMENSION = 2000
const JPEG_QUALITY = 0.8

export type PdfContent = {
  // texto das páginas digitais (null se nenhuma tiver texto)
  text: string | null
  // páginas escaneadas renderizadas como JPEG
  images: File[]
  pages: number
}

type PdfJs = typeof import('pdfjs-dist')

let pdfjsPromise: Promise<PdfJs> | null = null

// O pdf.js é servido de /public/pdfjs (copiado no postinstall por
// scripts/copy-pdf-worker.mjs) e importado direto pelo navegador, fora do
// webpack: assim não existe chunk do Next para falhar ao carregar.
function loadPdfJs(t: Translate<'PdfReader'>): Promise<PdfJs> {
  if (!pdfjsPromise) {
    const url = '/pdfjs/pdf.min.mjs'
    pdfjsPromise = (import(/* webpackIgnore: true */ url) as Promise<PdfJs>)
      .then((pdfjs) => {
        pdfjs.GlobalWorkerOptions.workerSrc = '/pdfjs/pdf.worker.min.mjs'
        return pdfjs
      })
      .catch((error) => {
        pdfjsPromise = null
        console.error(error)
        throw new Error(t('couldntLoadThePdfReaderReload'))
      })
  }
  return pdfjsPromise
}

async function pageToJpeg(
  page: import('pdfjs-dist').PDFPageProxy,
  fileName: string,
  n: number,
  t: Translate<'PdfReader'>,
) {
  const base = page.getViewport({ scale: 1 })
  const scale = Math.min(
    3,
    RENDER_MAX_DIMENSION / Math.max(base.width, base.height),
  )
  const viewport = page.getViewport({ scale })

  const canvas = document.createElement('canvas')
  canvas.width = Math.round(viewport.width)
  canvas.height = Math.round(viewport.height)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error(t('couldntReadThePdfInThis'))

  await page.render({ canvasContext: ctx, viewport }).promise
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY),
  )
  if (!blob) {
    throw new Error(t('pageFailed', { n, name: fileName }))
  }
  const name = fileName.replace(/\.pdf$/i, '') + `-p${n}.jpg`
  return new File([blob], name, { type: 'image/jpeg' })
}

/** As primeiras páginas como fotos, para guardar uma nota em PDF. */
export async function pdfToPhotos(
  file: File,
  t: Translate<'PdfReader'>,
  maxPages: number,
) {
  const pdfjs = await loadPdfJs(t)
  const data = new Uint8Array(await file.arrayBuffer())
  const pdf = await pdfjs.getDocument({ data }).promise
  try {
    const photos: File[] = []
    for (let n = 1; n <= Math.min(pdf.numPages, maxPages); n++)
      photos.push(await pageToJpeg(await pdf.getPage(n), file.name, n, t))
    return photos
  } finally {
    await pdf.destroy()
  }
}

export async function readPdf(
  file: File,
  t: Translate<'PdfReader'>,
): Promise<PdfContent> {
  const pdfjs = await loadPdfJs(t)
  const data = new Uint8Array(await file.arrayBuffer())
  const pdf = await pdfjs.getDocument({ data }).promise

  try {
    if (pdf.numPages > MAX_PDF_PAGES) {
      throw new Error(
        t('tooManyPages', {
          name: file.name,
          numPages: pdf.numPages,
          MAX_PDF_PAGES,
        }),
      )
    }

    const pageTexts: string[] = []
    const images: File[] = []

    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n)
      const content = await page.getTextContent()

      // agrupa os pedaços por linha (mesma coordenada y) para manter
      // data, descrição e valor de cada lançamento juntos
      const lines = new Map<number, { x: number; str: string }[]>()
      for (const item of content.items) {
        if (!('str' in item) || !item.str.trim()) continue
        const y = Math.round(item.transform[5])
        const x = item.transform[4]
        const line = lines.get(y) || []
        line.push({ x, str: item.str })
        lines.set(y, line)
      }
      const text = Array.from(lines.entries())
        .sort((a, b) => b[0] - a[0])
        .map(([, parts]) =>
          parts
            .sort((a, b) => a.x - b.x)
            .map((p) => p.str.trim())
            .join('  '),
        )
        .join('\n')

      if (text.replace(/\s/g, '').length >= MIN_PAGE_TEXT_CHARS) {
        pageTexts.push(`--- Página ${n} ---\n${text}`)
      } else {
        // página escaneada
        images.push(await pageToJpeg(page, file.name, n, t))
      }
      page.cleanup()
    }

    return {
      text: pageTexts.length > 0 ? pageTexts.join('\n\n') : null,
      images,
      pages: pdf.numPages,
    }
  } finally {
    await pdf.destroy()
  }
}
