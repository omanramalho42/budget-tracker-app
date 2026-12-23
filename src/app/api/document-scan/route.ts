import { extractCardInvoice } from '@/app/(dashboard)/_actions/invoice'
import { uploadAndScanReceipt } from '@/app/(dashboard)/transactions/_actions/upload-file'
import { PlanAccessError } from '@/lib/billing-access'
import { MAX_TOTAL_UPLOAD_BYTES } from '@/lib/compress-image'

export async function POST(request: Request) {
  if (request.headers.get('x-document-scan') !== '1')
    return new Response(null, { status: 403 })
  if (
    Number(request.headers.get('content-length')) >
    MAX_TOTAL_UPLOAD_BYTES + 1024 * 1024
  ) {
    return new Response(null, { status: 413 })
  }
  const form = await request.formData()
  const encoder = new TextEncoder()
  let cancelled = false
  const stream = new ReadableStream({
    cancel() {
      cancelled = true
    },
    async start(controller) {
      function send(event: unknown) {
        if (!cancelled)
          controller.enqueue(encoder.encode(JSON.stringify(event) + '\n'))
      }
      const report = (message: string) => send({ message })
      try {
        report('Enviando documento para análise…')
        if (form.get('kind') === 'invoice') {
          const result = await extractCardInvoice(form, report)
          send(result.ok ? { data: result.data } : { error: result.error })
        } else {
          send({ data: await uploadAndScanReceipt(form, report) })
        }
      } catch (error) {
        send({
          error: error instanceof PlanAccessError ? error.message
            : 'Não foi possível concluir a leitura. Confira o arquivo e tente novamente.',
        })
      } finally {
        if (!cancelled) controller.close()
      }
    },
  })
  return new Response(stream, {
    headers: {
      'Content-Type': 'application/x-ndjson',
      'Cache-Control': 'no-store, no-transform',
      'X-Accel-Buffering': 'no',
    },
  })
}
