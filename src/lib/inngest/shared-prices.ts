import { inngest } from '@/lib/inngest/client'
import { locateStores, syncSharedPrices } from '@/lib/shared-prices'

/** Mantém os preços compartilhados iguais aos gastos e localiza lojas novas. */
export const syncSharedPricesJob = inngest.createFunction(
  {
    id: 'sync-shared-prices',
    triggers: { event: 'app/shared-prices.sync' },
    retries: 3,
    // cada rodada em uma requisição própria, para caber no maxDuration
    checkpointing: false,
    // várias mudanças seguidas viram um envio só
    debounce: { key: 'event.data.userId', period: '30s' },
  },
  async ({ event, step }) => {
    const sent = await step.run('send-prices', () =>
      syncSharedPrices(String(event.data.userId)),
    )
    if (!sent) return
    // cada rodada localiza poucas lojas, no ritmo que o mapa aceita
    let remaining = Infinity
    for (let round = 0; round < 10; round++) {
      const next = await step.run(`locate-stores-${round}`, async () => {
        const result = await locateStores()
        return result.remaining
      })
      if (next === 0 || next >= remaining) return
      remaining = next
    }
  },
)
