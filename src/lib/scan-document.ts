import type { Translate } from '@/i18n/types'

export async function scanDocument<T>(
  kind: 'receipt' | 'invoice',
  form: FormData,
  report: (message: string) => void,
  t: Translate<'ScanDocument'>,
) {
  form.set('kind', kind)
  const response = await fetch('/api/document-scan', {
    method: 'POST',
    headers: { 'X-Document-Scan': '1' },
    body: form,
  })
  if (!response.ok || !response.body)
    throw new Error(t('couldntSendTheDocument'))
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  let pending = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) throw new Error(t('analysisInterruptedTryAgain'))
    const lines = (pending + value).split('\n')
    pending = lines.pop() || ''
    for (const line of lines) {
      const event = JSON.parse(line)
      if (event.error)
        throw Object.assign(new Error(event.error), { digest: event.plan })
      if (event.data) return event.data as T
      if (event.message) report(event.message)
    }
  }
}
