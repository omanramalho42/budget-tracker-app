import assert from "node:assert/strict";
import test from "node:test";

import { dueDaysIn, receivableHistory } from "./reminder-history";

test("separa por moeda e mês o que entrou e o que falta", () => {
  const [brl, usd] = receivableHistory(
    [
      { currency: "BRL", remaining: 100.1, dueDate: "2026-12-26" },
      { currency: "BRL", remaining: 0.2, dueDate: "2027-01-05" },
      { currency: "BRL", remaining: 40, dueDate: "2026-01-05" },
    ],
    [
      { currency: "BRL", month: "2026-12", amount: 50 },
      { currency: "USD", month: "2026-11", amount: 9 },
    ],
    "2026-12-25",
  );
  assert.deepEqual(
    brl.months.map(({ month }) => month),
    ["2026-09", "2026-10", "2026-11", "2026-12", "2027-01", "2027-02"],
  );
  assert.deepEqual(brl.months[3], {
    month: "2026-12",
    received: 50,
    open: 100.1,
  });
  // o atraso antigo não cabe no gráfico, mas conta no total
  assert.equal(brl.open, 140.3);
  assert.equal(usd.received, 9);
  assert.equal(usd.open, 0);
});

test("o calendário mostra as próximas repetições", () => {
  const monthly = { dueDate: "2027-01-31", recurrence: "MONTHLY" } as const;
  assert.deepEqual(dueDaysIn("2027-02", monthly, 31), ["2027-02-28"]);
  assert.deepEqual(dueDaysIn("2027-03", monthly, 31), ["2027-03-31"]);
  assert.deepEqual(dueDaysIn("2026-12", monthly, 31), []);
  const weekly = { dueDate: "2026-12-28", recurrence: "WEEKLY" } as const;
  assert.deepEqual(dueDaysIn("2027-01", weekly, 28), [
    "2027-01-04",
    "2027-01-11",
    "2027-01-18",
    "2027-01-25",
  ]);
  const once = { dueDate: "2026-12-28", recurrence: null };
  assert.deepEqual(dueDaysIn("2027-01", once, 28), []);
});
