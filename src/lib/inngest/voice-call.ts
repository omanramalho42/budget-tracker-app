import { inngest } from '@/lib/inngest/client'
import { MAX_CALL_MINUTES, PING_SECONDS } from '@/lib/assistant/config'
import { spendCredit } from '@/lib/assistant/credits'
import { finishCall } from '@/lib/assistant/voice'
import { prisma } from '@/lib/prisma'

/**
 * Cobra um crédito por minuto de chamada. Roda no servidor porque o navegador
 * fala direto com a OpenAI e não serve de relógio. O primeiro minuto já foi
 * cobrado ao abrir a chamada.
 */
export const meterVoiceCall = inngest.createFunction(
  {
    id: 'meter-voice-call',
    triggers: { event: 'app/assistant.voice.started' },
    checkpointing: false,
  },
  async ({ event, step }) => {
    const { callId } = event.data as { callId: string }
    for (let minute = 1; minute < MAX_CALL_MINUTES; minute++) {
      await step.sleep(`minute-${minute}`, '1m')
      const next = await step.run(`charge-${minute}`, async () => {
        const call = await prisma.voiceCall.findUnique({
          where: { id: callId },
        })
        if (!call || call.endedAt) return 'ended'
        const silence = Date.now() - call.lastSeenAt.getTime()
        if (silence > PING_SECONDS * 3 * 1000) return 'close'
        return (await spendCredit(call.userId)) ? 'continue' : 'close'
      })
      if (next === 'ended') return
      if (next === 'close') break
      if (minute === MAX_CALL_MINUTES - 1) await step.sleep('last-minute', '1m')
    }
    await step.run('close', () => finishCall(callId))
  },
)
