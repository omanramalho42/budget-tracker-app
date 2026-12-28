import 'server-only'
import Anthropic from '@anthropic-ai/sdk'
import { getRegion } from '@/i18n/region'
import { recordClaudeUsage } from '@/lib/ai-usage'
import { CHAT_MODEL } from './config'
import { financialSummary } from './context'
import { recentTurns } from './conversations'
import { listMemories, memoryTools, runMemoryTool } from './memory'
import { assistantRules } from './prompt'
import type { FoundReceipt } from '@/lib/receipt-photo-store'
import { chosenReaction, reactionTool } from './reaction-tool'
import { receiptTool, runReceiptTool } from './receipt-tool'
import { reminderTool, runReminderTool, type Draft } from './reminder-tool'
import type { PurchaseDraft } from '@/lib/services/purchase-agent'
import { purchaseTool, runPurchaseTool } from './purchase-tool'
import { runTransactionTool, transactionTool } from './transaction-tool'
import { trimToQuestion } from './transcript'

// memória, lembrete e um dado corrigido; mais que isso é laço
const MAX_ROUNDS = 4

/**
 * Responde à última mensagem gravada na conversa, em pedaços de texto. Lança
 * erro se não houver resposta. As contas e cobranças que ele preparar entram em
 * `drafts`, as fotos de comprovantes, em `receipts`, e as compras, em
 * `purchases`; sem essas listas, como na voz, ele não faz nenhuma dessas coisas.
 * `note` acompanha a última mensagem, sem ficar gravada na conversa.
 * `react` recebe o emoji, se ele reagir à mensagem.
 */
export async function* answer(
  userId: string,
  conversation: { id: string; assistantId: string | null },
  {
    voice,
    drafts,
    receipts,
    purchases,
    transactionRequestId,
    note,
    react,
  }: {
    voice: boolean
    drafts?: Draft[]
    receipts?: FoundReceipt[]
    purchases?: PurchaseDraft[]
    transactionRequestId?: string
    note?: string
    react?: (emoji: string) => Promise<void>
  },
): AsyncGenerator<string> {
  const [turns, summary, memories, { language }] = await Promise.all([
    recentTurns(conversation.id),
    financialSummary(userId, conversation.assistantId),
    listMemories(userId),
    getRegion(),
  ])
  const messages: Anthropic.Beta.BetaMessageParam[] = trimToQuestion(turns)
  if (!messages.length) throw new Error('Conversa sem pergunta')
  const question = messages[messages.length - 1]
  if (note) question.content = `${question.content}\n\n[${note}]`

  const client = new Anthropic({ timeout: 50_000, maxRetries: 1 })
  const tools = [
    ...memoryTools,
    ...(drafts ? [reminderTool] : []),
    ...(receipts ? [receiptTool] : []),
    ...(purchases ? [purchaseTool] : []),
    ...(transactionRequestId ? [transactionTool] : []),
    ...(react ? [reactionTool] : []),
  ]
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
        {
          type: 'text',
          text: assistantRules(language, voice, Boolean(transactionRequestId)),
        },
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
      } else if (receipts && call.name === receiptTool.name) {
        prepared = true
        results.push(await runReceiptTool(userId, call, receipts))
      } else if (purchases && call.name === purchaseTool.name) {
        prepared = true
        results.push(await runPurchaseTool(userId, call, purchases))
      } else if (transactionRequestId && call.name === transactionTool.name) {
        prepared = true
        results.push(
          await runTransactionTool(userId, transactionRequestId, call),
        )
      } else if (react && call.name === reactionTool.name) {
        const emoji = chosenReaction(call.input)
        if (emoji) await react(emoji)
        results.push({
          type: 'tool_result' as const,
          tool_use_id: call.id,
          content: emoji ? 'Reação enviada.' : 'Emoji inválido.',
          is_error: !emoji,
        })
      } else results.push(await runMemoryTool(userId, call))
    }
    // a pessoa já tem a resposta: o resultado da memória
    // ou da reação não muda nada. O do
    // lembrete, o da compra e o da foto mudam, porque podem não ter dado certo
    if (wrote && !prepared) break
    messages.push(
      { role: 'assistant', content: message.content },
      { role: 'user', content: results },
    )
  }
  if (!wrote) throw new Error('Resposta vazia')
}
