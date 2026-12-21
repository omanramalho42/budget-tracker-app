import { serve } from 'inngest/next'
import { inngest } from '@/lib/inngest/client'
import { sendDailyNewsSummary, sendSignUpEmail } from '@/lib/inngest/functions'

import { registerWhatsAppReceipt } from '@/lib/inngest/whatsapp-receipt'
import { deliverNotificationFn } from '@/lib/inngest/deliver-notification'

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [
    sendSignUpEmail,
    sendDailyNewsSummary,
    registerWhatsAppReceipt,
    deliverNotificationFn,
  ],
})
