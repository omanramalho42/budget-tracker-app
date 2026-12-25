import 'server-only'

import { isLanguage, type Language } from '@/i18n/config'
import { readPaid, startsPaid } from '@/lib/bill-paid-text'
import { payReminder } from '@/lib/pay-reminder'
import { prisma } from '@/lib/prisma'
import {
  formatDay,
  formatMoney,
  remainingAmount,
  REMINDER_TIME_ZONE,
  todayIn,
} from '@/lib/reminders'

const TEXTS: Record<
  Language,
  {
    paid: (title: string, amount: string) => string
    choose: (title: string) => string
    none: string
  }
> = {
  pt: {
    paid: (title, amount) =>
      `Pronto! Registrei ${title}, ${amount}, como paga hoje. Se o valor foi outro, ajuste a transação no app.`,
    choose: (title) =>
      `Qual delas você pagou? Responda, por exemplo, “paguei ${title}”. Se o valor mudou, escreva no fim: “paguei ${title} 142,50”.`,
    none: 'Não há conta com lembrete em aberto. Você pode conferir em Assistente, no app.',
  },
  en: {
    paid: (title, amount) =>
      `Done! I recorded ${title}, ${amount}, as paid today. If the amount was different, edit the transaction in the app.`,
    choose: (title) =>
      `Which one did you pay? Reply, for example, “paid ${title}”. If the amount changed, add it at the end: “paid ${title} 142.50”.`,
    none: 'There is no open bill reminder. You can check under Assistant in the app.',
  },
  es: {
    paid: (title, amount) =>
      `¡Listo! Registré ${title}, ${amount}, como pagada hoy. Si el importe fue otro, ajusta la transacción en la app.`,
    choose: (title) =>
      `¿Cuál pagaste? Responde, por ejemplo, “pagué ${title}”. Si el importe cambió, escríbelo al final: “pagué ${title} 142,50”.`,
    none: 'No hay ninguna cuenta con recordatorio pendiente. Puedes verlo en Asistente, en la app.',
  },
}

/**
 * Registra a conta que a pessoa diz que pagou e devolve a resposta, ou nulo se a
 * mensagem é outra. Só valem as que já tiveram aviso neste vencimento: depois de
 * paga, a que se repete não pode ter o mês seguinte pago por engano.
 */
export async function answerBillPaid(
  userId: string,
  chat: string,
  {
    text,
    tapped,
    named,
  }: {
    text: string | undefined
    /** Tocou no botão do lembrete. */
    tapped: boolean
    /** Só vale com o nome da conta. */
    named: boolean
  },
) {
  if (!tapped && !startsPaid(text)) return null
  const bills = await prisma.reminder.findMany({
    where: {
      userId,
      kind: 'payable',
      settledAt: null,
      notifiedStage: { not: null },
    },
    orderBy: [{ dueDate: 'asc' }, { createdAt: 'asc' }],
  })
  const texts = TEXTS[isLanguage(chat) ? chat : 'en']
  const said = tapped
    ? { index: null, amount: null }
    : readPaid(
        text,
        bills.map(({ title }) => title),
      )
  if (!said || (named && !tapped && said.index === null)) return null
  if (!bills.length) return tapped ? texts.none : null
  if (said.index === null && bills.length > 1)
    return [
      texts.choose(bills[0].title),
      ...bills
        .slice(0, 10)
        .map(
          (bill) =>
            `• ${bill.title}: ${formatMoney(remainingAmount(bill), bill.currency)}`,
        ),
    ].join('\n')

  const bill = bills[said.index ?? 0]
  const amount = said.amount ?? remainingAmount(bill)
  await payReminder(userId, {
    id: bill.id,
    amount,
    date: todayIn(REMINDER_TIME_ZONE),
    accountId: null,
    seen: { dueDate: formatDay(bill.dueDate), paidAmount: bill.paidAmount },
  })
  return texts.paid(bill.title, formatMoney(amount, bill.currency))
}
