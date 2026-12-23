import { getTranslations } from 'next-intl/server'
import { extractCardInvoice } from '@/app/(dashboard)/_actions/invoice'
import { uploadAndScanReceipt } from '@/app/(dashboard)/transactions/_actions/upload-file'
import { PlanAccessError } from '@/lib/billing-access'
import { MAX_TOTAL_UPLOAD_BYTES } from '@/lib/compress-image'

export async function POST(request: Request) {
  const t = await getTranslations('DocumentScan')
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
        report(t('sendingDocumentForAnalysis'))
        if (form.get('kind') === 'invoice') {
          const result = await extractCardInvoice(form, report)
          send(result.ok ? { data: result.data } : { error: result.error, plan: result.plan })
        } else {
          send({ data: await uploadAndScanReceipt(form, report) })
        }
      } catch (error) {
        send({
          plan: error instanceof PlanAccessError ? error.digest : undefined,
          error:
            error instanceof PlanAccessError
              ? (await getTranslations('PlanErrors'))(error.reason)
              : t('couldntFinishReadingCheckTheFile'),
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
