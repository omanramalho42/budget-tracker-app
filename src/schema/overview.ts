import { addYears, startOfDay } from 'date-fns'
import { z } from 'zod'

export function validDateRange({ from, to }: { from: Date; to: Date }) {
  const start = startOfDay(from)
  const end = startOfDay(to)
  return start <= end && end <= addYears(start, 1)
}

// As consultas enviam os dias do calendário convertidos por DateToUTCDate.
function queryDay(date: Date) {
  return new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
}

export const OverviewQuerySchema = z
  .object({
    from: z.coerce.date(),
    to: z.coerce.date(),
  })
  .refine(
    ({ from, to }) => validDateRange({ from: queryDay(from), to: queryDay(to) }),
    'Selecione um período de até 1 ano.',
  )
