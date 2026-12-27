import type Anthropic from '@anthropic-ai/sdk'

/** Emojis com que o Monny reage a uma mensagem da pessoa. */
export const REACTIONS = ['💜', '👏', '🎉', '💪', '😄', '🔥', '👍'] as const

export const reactionTool: Anthropic.Beta.BetaTool = {
  name: 'react',
  description:
    'Coloca um emoji na última mensagem da pessoa, como em um app de conversa. Só enfeita: não substitui a resposta.',
  input_schema: {
    type: 'object',
    properties: { emoji: { type: 'string', enum: [...REACTIONS] } },
    required: ['emoji'],
    additionalProperties: false,
  },
}

/** O emoji pedido, ou null se não for um dos permitidos. */
export function chosenReaction(input: unknown) {
  const emoji = (input as { emoji?: unknown } | null)?.emoji
  return REACTIONS.find((reaction) => reaction === emoji) ?? null
}
