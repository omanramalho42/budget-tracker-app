import 'server-only'
import twilio, { type Twilio } from 'twilio'

import { appUrl } from '@/lib/app-url'
import { failDebtorMessage, updateDebtorMessage } from '@/lib/debtor-log'

export type SendMark = {
  /** Marca o envio antes de ele sair e devolve o registro, ou nulo se já saiu. */
  claim: () => Promise<string | null>
  release: () => Promise<unknown>
}

/**
 * Envia pela Twilio no máximo uma vez. A marca só é desfeita quando a Twilio
 * responde que não aceitou: sem resposta, a mensagem pode ter saído, e repetir
 * incomodaria a pessoa.
 */
export async function sendOnce(
  client: Twilio,
  message: Parameters<Twilio['messages']['create']>[0],
  { claim, release }: SendMark,
) {
  const id = await claim()
  if (!id) return
  try {
    await client.messages.create({
      ...message,
      statusCallback: appUrl(`/api/twilio/lembretes/entrega?id=${id}`),
    })
    await updateDebtorMessage(id, 'sent', undefined).catch((reason) =>
      console.error('Falha ao registrar o lembrete.', reason),
    )
  } catch (error) {
    if (!(error instanceof twilio.RestException)) throw error
    await failDebtorMessage(id, `twilio_${error.code ?? error.status}`)
    // número ou modelo recusado: repetir não mudaria o resultado
    if (error.status === 400) {
      console.error(`A Twilio recusou o lembrete (código ${error.code})`)
      return
    }
    await release()
    throw error
  }
}
