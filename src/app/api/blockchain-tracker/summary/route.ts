import { blockchainAccount } from '@/services/blockchain/account'
import { blockchainSummary } from '@/services/blockchain/client'

// sem as variáveis do serviço, o build guardaria a resposta vazia para sempre
export const dynamic = 'force-dynamic'

/**
 * Dados do atalho do Cofrinho. `visible` falso o esconde. É uma rota, e não uma
 * server action, porque elas rodam uma por vez: a espera pelo outro app
 * seguraria o salvamento de um objetivo.
 */
export async function GET() {
  const account = await blockchainAccount()
  return Response.json(
    account
      ? { visible: true, summary: await blockchainSummary(account.id) }
      : { visible: false, summary: null },
  )
}
