import 'server-only'
import type Anthropic from '@anthropic-ai/sdk'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'

const MAX_MEMORIES = 50

export const memoryTools: Anthropic.Beta.BetaTool[] = [
  {
    name: 'remember',
    description:
      'Guarda um fato duradouro sobre a pessoa, para lembrar em outras conversas.',
    input_schema: {
      type: 'object',
      properties: {
        fact: {
          type: 'string',
          description:
            'Uma frase curta em terceira pessoa. Ex.: "Quer comprar um carro até o fim de 2027."',
        },
      },
      required: ['fact'],
      additionalProperties: false,
    },
    eager_input_streaming: true,
  },
  {
    name: 'forget',
    description:
      'Apaga uma lembrança que mudou ou que a pessoa pediu para esquecer.',
    input_schema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'O id da lembrança.' },
      },
      required: ['id'],
      additionalProperties: false,
    },
    eager_input_streaming: true,
  },
]

const rememberInput = z.object({ fact: z.string().trim().min(1).max(300) })
const forgetInput = z.object({ id: z.string().uuid() })

export const listMemories = (userId: string) =>
  prisma.assistantMemory.findMany({
    where: { userId },
    orderBy: { createdAt: 'asc' },
    select: { id: true, content: true },
  })

export async function runMemoryTool(
  userId: string,
  call: Anthropic.Beta.BetaToolUseBlock,
): Promise<Anthropic.Beta.BetaToolResultBlockParam> {
  const result = (content: string, is_error = false) => ({
    type: 'tool_result' as const,
    tool_use_id: call.id,
    content,
    is_error,
  })
  if (call.name === 'remember') {
    const input = rememberInput.safeParse(call.input)
    if (!input.success) return result('Fato inválido.', true)
    if (
      (await prisma.assistantMemory.count({ where: { userId } })) >=
      MAX_MEMORIES
    )
      return result('Memória cheia. Apague uma lembrança antiga antes.', true)
    await prisma.assistantMemory.create({
      data: { userId, content: input.data.fact },
    })
    return result('Guardado.')
  }
  if (call.name === 'forget') {
    const input = forgetInput.safeParse(call.input)
    if (!input.success) return result('Id inválido.', true)
    const { count } = await prisma.assistantMemory.deleteMany({
      where: { id: input.data.id, userId },
    })
    return count
      ? result('Apagado.')
      : result('Lembrança não encontrada.', true)
  }
  return result('Ferramenta desconhecida.', true)
}
