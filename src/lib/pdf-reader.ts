'use client'

// Lê PDFs no navegador com pdf.js, para não enviar arquivos enormes ao servidor.
// Faturas digitais (a maioria) têm texto: extraímos só o texto, que tem poucos
// KB mesmo quando o PDF tem dezenas de MB por causa de imagens e fontes.
// PDFs escaneados (sem texto) viram imagens JPEG leves, uma por página.

const MAX_PAGES = 20
const MIN_TEXT_CHARS = 200
const RENDER_MAX_DIMENSION = 2000
const JPEG_QUALITY = 0.8

export type PdfContent =
  | { kind: 'text'; text: string; pages: number }
  | { kind: 'images'; images: File[]; pages: number }

async function loadPdfJs() {
  const pdfjs = await import('pdfjs-dist')
  if (!pdfjs.GlobalWorkerOptions.workerSrc) {
    // o worker fica em /public (cópia de node_modules/pdfjs-dist/build) porque
    // o minificador do Next não consegue processá-lo; a versão do pacote está
    // fixada no package.json para os dois não divergirem
    pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs'
  }
  return pdfjs
}

export async function readPdf(file: File): Promise<PdfContent> {
  const pdfjs = await loadPdfJs()
  const data = new Uint8Array(await file.arrayBuffer())
  const pdf = await pdfjs.getDocument({ data }).promise

  try {
    if (pdf.numPages > MAX_PAGES) {
      throw new Error(
        `O PDF "${file.name}" tem ${pdf.numPages} páginas. O limite é ${MAX_PAGES}.`,
      )
    }

    // 1. tenta o texto
    const pageTexts: string[] = []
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

      pageTexts.push(`--- Página ${n} ---\n${text}`)
      page.cleanup()
    }

    const fullText = pageTexts.join('\n\n')
    const meaningful = fullText.replace(/--- Página \d+ ---/g, '').trim()
    if (meaningful.length >= MIN_TEXT_CHARS) {
      return { kind: 'text', text: fullText, pages: pdf.numPages }
    }

    // 2. sem texto (PDF escaneado): renderiza cada página como JPEG
    const images: File[] = []
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n)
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
      if (blob) {
        const name = file.name.replace(/\.pdf$/i, '') + `-p${n}.jpg`
        images.push(new File([blob], name, { type: 'image/jpeg' }))
      }
      page.cleanup()
    }

    return { kind: 'images', images, pages: pdf.numPages }
  } finally {
    await pdf.destroy()
  }
}
