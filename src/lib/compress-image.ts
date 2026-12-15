// Limite do plano do Cloudinary por arquivo (e margem para o limite de 20 MB
// das Server Actions em next.config.mjs)
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024
export const MAX_TOTAL_UPLOAD_BYTES = 18 * 1024 * 1024

const MAX_DIMENSION = 2400
const JPEG_QUALITY = 0.82

export function formatBytes(bytes: number) {
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`
}

// Reduz fotos grandes no navegador (redimensiona e converte para JPEG) antes
// do envio. Fotos de celular costumam ter vários MB; a IA lê bem a 2400px.
// PDFs e formatos que o navegador não abre (ex.: HEIC) voltam como vieram.
export async function compressImage(file: File): Promise<File> {
  if (!file.type.startsWith('image/') || file.type === 'image/gif') return file

  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    return file
  }

  const scale = Math.min(
    1,
    MAX_DIMENSION / Math.max(bitmap.width, bitmap.height),
  )

  // já é pequena: só recomprime se passar de ~1,5 MB
  if (scale === 1 && file.size < 1.5 * 1024 * 1024) {
    bitmap.close()
    return file
  }

  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    bitmap.close()
    return file
  }
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY),
  )
  if (!blob || blob.size >= file.size) return file

  const name = file.name.replace(/\.[^.]+$/, '') + '.jpg'
  return new File([blob], name, { type: 'image/jpeg' })
}

// Comprime as imagens e confere os limites. Devolve os arquivos prontos ou a
// mensagem de erro para mostrar ao usuário.
export async function prepareUploads(
  files: File[],
): Promise<{ files: File[] } | { error: string }> {
  const prepared = await Promise.all(files.map(compressImage))

  const tooLarge = prepared.find((file) => file.size > MAX_UPLOAD_BYTES)
  if (tooLarge) {
    const isPdf = tooLarge.type === 'application/pdf'
    return {
      error: isPdf
        ? `O PDF "${tooLarge.name}" tem ${formatBytes(tooLarge.size)} e o limite é ${formatBytes(MAX_UPLOAD_BYTES)}. Envie só as páginas com os lançamentos ou tire fotos/prints delas.`
        : `A imagem "${tooLarge.name}" tem ${formatBytes(tooLarge.size)} mesmo depois de reduzida (limite ${formatBytes(MAX_UPLOAD_BYTES)}). Tente um print ou uma foto em JPG/PNG.`,
    }
  }

  const total = prepared.reduce((acc, file) => acc + file.size, 0)
  if (total > MAX_TOTAL_UPLOAD_BYTES) {
    return {
      error: `Os arquivos somam ${formatBytes(total)}; o limite por envio é ${formatBytes(MAX_TOTAL_UPLOAD_BYTES)}. Envie menos páginas por vez.`,
    }
  }

  return { files: prepared }
}
