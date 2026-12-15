// app/(dashboard)/_components/bank-accounts.tsx
import { prisma } from '@/lib/prisma'

type Props = { userId: string; currency: string }

export default async function BankAccounts({ userId, currency }: Props) {
  const fmt = new Intl.NumberFormat('pt-BR', { style: 'currency', currency })

  const connections = await prisma.bankConnection.findMany({
    where: { userId },
    include: { accounts: true },
    orderBy: { createdAt: 'desc' },
  })

  if (connections.length === 0) return null

  const transactions = await prisma.transaction.findMany({
    where: { userId, bankAccountId: { not: null } },
    include: { bankAccount: true },
    orderBy: { date: 'desc' },
    take: 20,
  })

  return (
    <section className="mt-8 space-y-6">
      <h2 className="text-2xl font-bold">Contas conectadas 🏦</h2>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {connections.flatMap((conn) =>
          conn.accounts.map((acc) => (
            <div key={acc.id} className="rounded-lg border bg-card p-4">
              <p className="text-sm text-muted-foreground">
                {conn.connectorName} · {acc.type === 'CREDIT' ? 'Cartão' : 'Conta'}
              </p>
              <p className="font-medium">{acc.name}</p>
              <p className="mt-2 text-2xl font-bold">{fmt.format(acc.balance)}</p>
              <p className="text-xs text-muted-foreground">
                {acc.type === 'CREDIT' ? 'Fatura atual' : 'Saldo'}
                {conn.lastSyncAt &&
                  ` · atualizado em ${conn.lastSyncAt.toLocaleDateString('pt-BR')}`}
              </p>
            </div>
          ))
        )}
      </div>

      <div className="rounded-lg border bg-card">
        <h3 className="border-b p-4 font-semibold">Últimas transações importadas</h3>
        {transactions.length === 0 ? (
          <p className="p-4 text-sm text-muted-foreground">Nenhuma transação importada ainda.</p>
        ) : (
          <ul className="divide-y">
            {transactions.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <p className="truncate font-medium">{t.description}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {t.date.toLocaleDateString('pt-BR')} · {t.bankAccount?.name}
                  </p>
                </div>
                <span
                  className={`shrink-0 font-semibold ${
                    t.type === 'income' ? 'text-emerald-500' : 'text-rose-500'
                  }`}
                >
                  {t.type === 'income' ? '+' : '-'} {fmt.format(t.amount)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}