'use client'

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

async function loadPdfJs() {
  // build "legacy": traz os polyfills (ex.: Promise.withResolvers) que
  // navegadores um pouco mais antigos, como Safari 16, não têm
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs')
  if (!pdfjs.GlobalWorkerOptions.workerSrc) {
    // o worker é copiado de node_modules para /public no postinstall
    // (scripts/copy-pdf-worker.mjs) porque o minificador do Next não
    // consegue processá-lo
    pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs'
  }
  return pdfjs
}

export async function readPdf(file: File): Promise<PdfContent> {
  const pdfjs = await loadPdfJs()
  const data = new Uint8Array(await file.arrayBuffer())
  const pdf = await pdfjs.getDocument({ data }).promise

  try {
    if (pdf.numPages > MAX_PDF_PAGES) {
      throw new Error(
        `O PDF "${file.name}" tem ${pdf.numPages} páginas. O limite é ${MAX_PDF_PAGES}.`,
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
        // página escaneada: renderiza como JPEG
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
        if (!ctx) throw new Error('Não foi possível ler o PDF neste navegador')

        await page.render({ canvasContext: ctx, viewport }).promise
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY),
        )
        if (!blob) {
          throw new Error(
            `Não foi possível converter a página ${n} de "${file.name}"`,
          )
        }
        const name = file.name.replace(/\.pdf$/i, '') + `-p${n}.jpg`
        images.push(new File([blob], name, { type: 'image/jpeg' }))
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
