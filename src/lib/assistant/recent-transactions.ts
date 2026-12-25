const RECENT_LIMIT = 80

type Entry = {
  type: string
  amount: number
  /** Dia do calendário, gravado à meia-noite em UTC. */
  date: Date
  createdAt: Date
  description: string
  category: { name: string }
}

/**
 * Os lançamentos até hoje, do mais novo para o mais antigo. `desde` diz a
 * partir de que dia a lista está completa: antes dele, faltar um lançamento
 * não quer dizer que ele não existe.
 */
export function recentTransactions(
  entries: Entry[],
  { start, today }: { start: string; today: string },
) {
  const day = (entry: Entry) => entry.date.toISOString().slice(0, 10)
  const past = entries
    .filter((entry) => day(entry) <= today)
    .sort(
      (a, b) =>
        day(b).localeCompare(day(a)) ||
        b.createdAt.getTime() - a.createdAt.getTime(),
    )
  // o dia cortado ao meio sai inteiro, para nenhum total sair errado
  const cut = past.length > RECENT_LIMIT ? day(past[RECENT_LIMIT]) : null
  const complete = cut ? past.filter((entry) => day(entry) > cut) : past
  // um dia só com mais lançamentos que o limite: melhor parcial que nada
  const list = complete.length ? complete : past.slice(0, RECENT_LIMIT)

  return {
    desde: !cut ? start : complete.length ? day(complete.at(-1)!) : null,
    lista: list.map((entry) => ({
      dia: day(entry),
      tipo: entry.type === 'income' ? 'deposito' : 'retirada',
      valor: entry.amount,
      categoria: entry.category.name,
      descricao: entry.description.slice(0, 80),
    })),
  }
}
