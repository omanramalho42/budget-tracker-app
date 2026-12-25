import 'server-only'
import Anthropic from '@anthropic-ai/sdk'
import { getRegion } from '@/i18n/region'
import { recordClaudeUsage } from '@/lib/ai-usage'
import { CHAT_MODEL } from './config'
import { financialSummary } from './context'
import { recentTurns } from './conversations'
import { listMemories, memoryTools, runMemoryTool } from './memory'
import { assistantRules } from './prompt'
import { reminderTool, runReminderTool, type Draft } from './reminder-tool'
import { trimToQuestion } from './transcript'

// memória, lembrete e um dado corrigido; mais que isso é laço
const MAX_ROUNDS = 4

/**
 * Responde à última mensagem gravada na conversa, em pedaços de texto. Lança
 * erro se não houver resposta. As contas e cobranças que ele preparar entram em
 * `drafts`; sem essa lista, como na voz, ele não prepara nenhuma.
 */
export async function* answer(
  userId: string,
  conversation: { id: string; assistantId: string | null },
  { voice, drafts }: { voice: boolean; drafts?: Draft[] },
): AsyncGenerator<string> {
  const [turns, summary, memories, { language }] = await Promise.all([
    recentTurns(conversation.id),
    financialSummary(userId, conversation.assistantId),
    listMemories(userId),
    getRegion(),
  ])
  const messages: Anthropic.Beta.BetaMessageParam[] = trimToQuestion(turns)
  if (!messages.length) throw new Error('Conversa sem pergunta')

  const client = new Anthropic({ timeout: 50_000, maxRetries: 1 })
  const tools = drafts ? [...memoryTools, reminderTool] : memoryTools
  let wrote = false
  for (let round = 0; round < MAX_ROUNDS; round++) {
    // o texto depois de uma ferramenta começa em outro parágrafo
    let gap = wrote
    const stream = client.beta.messages.stream({
      model: CHAT_MODEL,
      max_tokens: 8000,
      // conversa curta: pensar pouco deixa a resposta rápida
      output_config: { effort: 'low' },
      cache_control: { type: 'ephemeral' },
      system: [
        { type: 'text', text: assistantRules(language, voice) },
        {
          type: 'text',
          text: `Resumo financeiro: ${JSON.stringify(summary)}\n\nO que você lembra: ${JSON.stringify(memories)}`,
          cache_control: { type: 'ephemeral' },
        },
      ],
      tools,
      messages,
      // se o filtro de segurança recusar por engano, outro modelo responde
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
    })
    for await (const event of stream) {
      if (
        event.type === 'content_block_delta' &&
        event.delta.type === 'text_delta' &&
        event.delta.text
      ) {
        wrote = true
        if (gap) yield '\n\n'
        gap = false
        yield event.delta.text
      }
    }
    const message = await stream.finalMessage()
    await recordClaudeUsage(userId, 'assistant', message.model, message.usage)
    if (message.stop_reason !== 'tool_use') break

    const calls = message.content.filter((block) => block.type === 'tool_use')
    const results = []
    let prepared = false
    for (const call of calls) {
      if (drafts && call.name === reminderTool.name) {
        prepared = true
        results.push(await runReminderTool(userId, call, drafts))
      } else results.push(await runMemoryTool(userId, call))
    }
    // a pessoa já tem a resposta: o resultado da memória não muda nada. O do
    // lembrete muda, porque ele pode não ter sido preparado
    if (wrote && !prepared) break
    messages.push(
      { role: 'assistant', content: message.content },
      { role: 'user', content: results },
    )
  }
  if (!wrote) throw new Error('Resposta vazia')
}
