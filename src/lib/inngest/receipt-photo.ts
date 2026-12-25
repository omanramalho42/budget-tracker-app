import { inngest } from '@/lib/inngest/client'
import { keepWhatsAppPhoto } from '@/lib/receipt-photo-store'

/** Anexa ao lançamento confirmado a foto que a pessoa mandou no WhatsApp. */
export const keepReceiptPhoto = inngest.createFunction(
  {
    id: 'keep-whatsapp-receipt-photo',
    triggers: { event: 'app/whatsapp.receipt.confirmed' },
    concurrency: { limit: 1, key: 'event.data.messageSid' },
  },
  async ({ event, step }) => {
    const { userId, messageSid } = event.data
    const url = await step.run('keep-photo', () =>
      keepWhatsAppPhoto(userId, messageSid),
    )
    return { kept: Boolean(url) }
  },
)
