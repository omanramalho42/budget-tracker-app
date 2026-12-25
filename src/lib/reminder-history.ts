// Números do gráfico de valores a receber e dias do calendário de contas. É
// cálculo puro (sem rede nem banco), para poder ser testado e usado na tela.
import { formatDay, nextDueDate, parseDay, type Recurrence } from "./reminders";

/** Meses do gráfico: os três anteriores, o atual e os dois seguintes. */
const MONTHS_BACK = 3;
const MONTHS_AHEAD = 2;

/** Mês em AAAA-MM, `count` meses depois de `day`. */
const shiftMonth = (day: string, count: number) => {
  const date = parseDay(day);
  return formatDay(
    new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + count, 1)),
  ).slice(0, 7);
};

export const firstHistoryMonth = (today: string) =>
  parseDay(`${shiftMonth(today, -MONTHS_BACK)}-01`);

export type ReceivedMonth = { currency: string; month: string; amount: number };

const round = (value: number) => Math.round(value * 100) / 100;

/**
 * Por moeda e mês, o que já entrou e o que ainda falta. O que falta fica no mês
 * combinado, mesmo atrasado; atrasos anteriores ao gráfico só entram no total.
 */
export function receivableHistory(
  open: { currency: string; remaining: number; dueDate: string }[],
  received: ReceivedMonth[],
  today: string,
) {
  const months = Array.from(
    { length: MONTHS_BACK + MONTHS_AHEAD + 1 },
    (_, i) => shiftMonth(today, i - MONTHS_BACK),
  );
  const currencies = Array.from(
    new Set([...open, ...received].map(({ currency }) => currency)),
  );
  const sum = (values: number[]) =>
    round(values.reduce((total, value) => total + value, 0));
  return currencies.map((currency) => {
    const due = open.filter((item) => item.currency === currency);
    const paid = received.filter((item) => item.currency === currency);
    return {
      currency,
      open: sum(due.map(({ remaining }) => remaining)),
      received: sum(paid.map(({ amount }) => amount)),
      months: months.map((month) => ({
        month,
        received: sum(
          paid.filter((p) => p.month === month).map(({ amount }) => amount),
        ),
        open: sum(
          due
            .filter(({ dueDate }) => dueDate.startsWith(month))
            .map(({ remaining }) => remaining),
        ),
      })),
    };
  });
}

/** Vencimentos de uma conta dentro do mês, contando as próximas repetições. */
export function dueDaysIn(
  month: string,
  { dueDate, recurrence }: { dueDate: string; recurrence: Recurrence | null },
  dueDay: number,
) {
  const days: string[] = [];
  let due = parseDay(dueDate);
  while (formatDay(due).slice(0, 7) <= month) {
    if (formatDay(due).startsWith(month)) days.push(formatDay(due));
    if (!recurrence) break;
    due = nextDueDate(due, recurrence, dueDay);
  }
  return days;
}
