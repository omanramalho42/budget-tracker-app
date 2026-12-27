import 'server-only'
import { z } from 'zod'

import type { CdiRate } from '@/lib/cdi-yield'
import { prisma } from '@/lib/prisma'
import { parseDay } from '@/lib/reminders'
import { todayInBrazil } from '@/lib/whatsapp-assistant/understand'

const CDI_URL = 'https://brasilapi.com.br/api/taxas/v1/cdi'
const SIX_HOURS = 6 * 60 * 60
const responseSchema = z.object({ valor: z.number().positive().max(100) })

async function currentCdi() {
  try {
    const response = await fetch(CDI_URL, {
      next: { revalidate: SIX_HOURS },
      signal: AbortSignal.timeout(4_000),
    })
    if (!response.ok) throw new Error(`BrasilAPI respondeu ${response.status}`)
    return responseSchema.parse(await response.json()).valor
  } catch (error) {
    // vale a última taxa guardada
    console.error('Não foi possível consultar o CDI.', error)
    return null
  }
}

/**
 * Taxas do CDI conhecidas, da mais antiga para a mais nova. Uma mudança fica
 * guardada com o dia de hoje, para os dias passados seguirem com a taxa deles.
 */
export async function cdiRates(): Promise<CdiRate[]> {
  const [rates, annualRate] = await Promise.all([
    prisma.cdiRate.findMany({ orderBy: { since: 'asc' } }),
    currentCdi(),
  ])
  if (annualRate === null || rates.at(-1)?.annualRate === annualRate)
    return rates
  const since = parseDay(todayInBrazil())
  await prisma.cdiRate.upsert({
    where: { since },
    create: { since, annualRate },
    update: { annualRate },
  })
  return [...rates.filter((rate) => rate.since < since), { since, annualRate }]
}
