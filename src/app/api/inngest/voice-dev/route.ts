import { serve } from 'inngest/next'
import type { NextRequest } from 'next/server'

import { inngest } from '@/lib/inngest/client'
import { answerCallRequest } from '@/lib/inngest/monny-call'
import { placeReminderCall } from '@/lib/inngest/reminder-calls'
import { meterVoiceCall } from '@/lib/inngest/voice-call'

const handlers = serve({
  client: inngest,
  functions: [meterVoiceCall, placeReminderCall, answerCallRequest],
})

function localOnly(handler: typeof handlers.GET) {
  return (request: NextRequest, context: Parameters<typeof handler>[1]) =>
    process.env.NODE_ENV === 'development'
      ? handler(request, context)
      : new Response(null, { status: 404 })
}

export const GET = localOnly(handlers.GET)
export const POST = localOnly(handlers.POST)
export const PUT = localOnly(handlers.PUT)
