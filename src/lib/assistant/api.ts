import { z } from 'zod'
import { MAX_QUESTION_LENGTH } from './config'

// Formatos trocados entre a tela do assistente e as rotas /api/assistant

export const target = {
  conversationId: z.string().uuid().optional(),
  assistantId: z.string().uuid().optional(),
}
export const chatInput = z.object({
  ...target,
  text: z.string().trim().min(1).max(MAX_QUESTION_LENGTH),
})
export const voiceInput = z.object({
  ...target,
  sdp: z.string().min(1).max(100_000),
})
export const turnsInput = z.object({
  turns: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().trim().min(1).max(4000),
      }),
    )
    .max(60),
})
export const syncInput = turnsInput.extend({ end: z.boolean() })
export const voiceAnswerInput = turnsInput.extend({
  delegationId: z.string().min(1).max(200).optional(),
})

/** Uma linha de JSON por evento na resposta do chat. */
export type ChatEvent =
  | { type: 'start'; conversationId: string }
  | { type: 'text'; text: string }
  | { type: 'done' }
  | { type: 'error'; error: string }

export type VoiceStart = {
  callId: string
  conversationId: string
  sdp: string
}
