import type { ProductSearchProvider } from './types'

/** Tempo para a fonte lenta quando a rápida já trouxe ofertas. */
const EXTRA_WAIT_MS = 20_000

/**
 * Pergunta às duas fontes ao mesmo tempo e junta as ofertas. Se a rápida achou
 * algo, a lenta tem até `extraWaitMs`, contados do início, para completar. Só
 * falha se as duas falharem.
 */
export const combinedProvider = (
  fast: ProductSearchProvider,
  slow: ProductSearchProvider,
  extraWaitMs = EXTRA_WAIT_MS,
): ProductSearchProvider => ({
  async search(query) {
    const limit = new AbortController()
    const signal = query.signal
      ? AbortSignal.any([query.signal, limit.signal])
      : limit.signal
    const startedAt = Date.now()
    let timer: ReturnType<typeof setTimeout> | undefined
    const results = await Promise.allSettled([
      fast.search(query).then((offers) => {
        if (offers.length)
          timer = setTimeout(
            () => limit.abort(new Error('A fonte lenta passou do tempo')),
            Math.max(0, startedAt + extraWaitMs - Date.now()),
          )
        return offers
      }),
      slow.search({ ...query, signal }),
    ])
    clearTimeout(timer)
    const failures = results.flatMap((result) =>
      result.status === 'rejected' ? [result.reason] : [],
    )
    if (failures.length === results.length) throw new AggregateError(failures)
    for (const reason of failures)
      console.warn(
        'Uma das fontes de ofertas falhou.',
        reason instanceof Error ? reason.message : reason,
      )
    return results.flatMap((result) =>
      result.status === 'fulfilled' ? result.value : [],
    )
  },
})
