import 'server-only'
import type Anthropic from '@anthropic-ai/sdk'
import { prisma } from '@/lib/prisma'
import { remindersAllowed } from '@/lib/reminder-access'
import { MAX_RECEIVABLES } from '@/lib/reminders'
import type { ReminderInput } from '@/schema/reminder'
import { toReminderDraft } from './reminder-draft'

/** Cartões de confirmação em uma mesma resposta. */
const MAX_DRAFTS = 5

export type Draft = { data: ReminderInput; currency: string }

export const reminderTool: Anthropic.Beta.BetaTool = {
  name: 'prepare_reminder',
  description:
    'Prepara o cadastro de uma conta a pagar ou de um valor que alguém deve à pessoa. Mostra um cartão para ela conferir e salvar; nada é cadastrado antes do toque dela. Use uma vez para cada conta ou devedor.',
  input_schema: {
    type: 'object',
    properties: {
      kind: {
        type: 'string',
        enum: ['payable', 'receivable'],
        description:
          'payable: conta que a pessoa vai pagar. receivable: valor que alguém deve a ela.',
      },
      title: {
        type: 'string',
        description:
          'Nome da conta ou de quem deve, com até 60 letras. Ex.: "Conta de luz", "João".',
      },
      amount: { type: 'number', description: 'Valor total, maior que zero.' },
      dueDate: {
        type: 'string',
        description: 'Vencimento ou data combinada, em AAAA-MM-DD.',
      },
      recurrence: {
        type: 'string',
        enum: ['WEEKLY', 'MONTHLY', 'YEARLY'],
        description: 'Só se repetir. Não envie se acontecer uma vez.',
      },
      phone: {
        type: 'string',
        description:
          'WhatsApp de quem deve, com DDD, só se a pessoa informou. Fora do Brasil, com + e o código do país.',
      },
    },
    required: ['kind', 'title', 'amount', 'dueDate'],
    additionalProperties: false,
  },
  eager_input_streaming: true,
}

/** Confere o pedido e guarda o rascunho em `drafts`. */
export async function runReminderTool(
  userId: string,
  call: Anthropic.Beta.BetaToolUseBlock,
  drafts: Draft[],
): Promise<Anthropic.Beta.BetaToolResultBlockParam> {
  const result = (content: string, is_error = false) => ({
    type: 'tool_result' as const,
    tool_use_id: call.id,
    content,
    is_error,
  })
  if (!(await remindersAllowed(userId)))
    return result(
      'Nada foi preparado: contas a pagar e cobranças fazem parte do plano Deluxe, que a pessoa não tem. Os planos ficam em Planos.',
      true,
    )
  const data = toReminderDraft(call.input)
  if (!data)
    return result(
      'Nada foi preparado: confira o nome, o valor, a data em AAAA-MM-DD e o telefone com DDD.',
      true,
    )
  if (drafts.length >= MAX_DRAFTS)
    return result(
      `Nada foi preparado: são até ${MAX_DRAFTS} por resposta. Ofereça continuar na próxima.`,
      true,
    )
  if (data.kind === 'receivable') {
    const active = await prisma.reminder.count({
      where: { userId, kind: 'receivable', settledAt: null, pausedAt: null },
    })
    const waiting = drafts.filter((draft) => draft.data.kind === 'receivable')
    if (active + waiting.length >= MAX_RECEIVABLES)
      return result(
        `Nada foi preparado: o limite é de ${MAX_RECEIVABLES} cobranças ativas, e ${active} já estão. A pessoa precisa pausar, receber ou excluir uma em Assistente.`,
        true,
      )
  }
  const settings = await prisma.userSettings.findUnique({
    where: { userId },
    select: { currency: true },
  })
  drafts.push({ data, currency: settings?.currency || 'BRL' })
  return result(
    'O cartão aparece logo abaixo da sua resposta, com o botão Salvar. Ainda não está cadastrado.',
  )
}
