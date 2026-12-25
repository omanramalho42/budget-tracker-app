import assert from "node:assert/strict";
import test from "node:test";

import {
  daysUntil,
  formatDay,
  hourIn,
  inviterName,
  dueHour,
  inviteStatus,
  nextDueDate,
  parseDay,
  pendingStage,
  remainingAmount,
  settle,
  todayIn,
  whatsappLink,
} from "./reminders";

const next = (
  day: string,
  recurrence: Parameters<typeof nextDueDate>[1],
  dueDay: number,
) => formatDay(nextDueDate(parseDay(day), recurrence, dueDay));

test("o próximo vencimento respeita meses curtos e volta ao dia combinado", () => {
  assert.equal(next("2027-01-31", "MONTHLY", 31), "2027-02-28");
  assert.equal(next("2027-02-28", "MONTHLY", 31), "2027-03-31");
  assert.equal(next("2026-12-10", "MONTHLY", 10), "2027-01-10");
  assert.equal(next("2028-02-29", "YEARLY", 29), "2029-02-28");
  assert.equal(next("2026-12-28", "WEEKLY", 28), "2027-01-04");
});

test("cada aviso sai uma vez: antes, no dia e no atraso", () => {
  const stage = (today: string, notifiedStage: string | null = null) =>
    pendingStage(
      {
        kind: "payable",
        hour: 8,
        dueDate: parseDay("2027-01-10"),
        daysBefore: 3,
        notifiedStage,
      },
      parseDay(today),
      8,
    );
  assert.equal(stage("2027-01-06"), null);
  assert.equal(stage("2027-01-07"), "before");
  assert.equal(stage("2027-01-08", "before"), null);
  assert.equal(stage("2027-01-10", "before"), "due");
  assert.equal(stage("2027-01-10", "due"), null);
  assert.equal(stage("2027-01-11", "due"), "late");
  assert.equal(stage("2027-01-12", "late"), null);
  assert.equal(stage("2027-03-10"), null);
});

test("o aviso espera a hora escolhida e quem cobra sabe uma hora antes", () => {
  const stage = (kind: string, today: string, hour: number) =>
    pendingStage(
      {
        kind,
        hour: 15,
        dueDate: parseDay("2027-01-10"),
        daysBefore: 3,
        notifiedStage: null,
      },
      parseDay(today),
      hour,
    );
  assert.equal(stage("payable", "2027-01-10", 14), null);
  assert.equal(stage("payable", "2027-01-10", 15), "due");
  assert.equal(stage("receivable", "2027-01-10", 14), "due");
  // criado depois da hora: o do dia ainda sai, o de dias antes não
  assert.equal(stage("payable", "2027-01-10", 18), "due");
  assert.equal(stage("payable", "2027-01-08", 18), null);
  assert.equal(stage("payable", "2027-01-08", 15), "before");
});

test("a hora segue o fuso pedido", () => {
  const at = (time: string) =>
    hourIn("America/Fortaleza", new Date(`2026-12-26T${time}Z`));
  assert.equal(at("03:00:00"), 0);
  assert.equal(at("12:59:00"), 9);
});

test("hoje segue o fuso pedido", () => {
  const now = new Date("2026-12-26T01:00:00Z");
  assert.equal(todayIn("America/Fortaleza", now), "2026-12-25");
  assert.equal(daysUntil(parseDay("2026-12-26"), parseDay("2026-12-25")), 1);
});

test("conta paga fecha ou passa para o mês seguinte, com qualquer valor", () => {
  const now = new Date();
  const bill = {
    kind: "payable",
    amount: 120,
    paidAmount: 0,
    dueDate: parseDay("2027-01-31"),
    dueDay: 31,
    recurrence: null,
  };
  assert.deepEqual(settle(bill, 98.4, now), {
    paidAmount: 98.4,
    settledAt: now,
  });
  assert.deepEqual(settle({ ...bill, recurrence: "MONTHLY" }, 98.4, now), {
    paidAmount: 0,
    notifiedStage: null,
    dueDate: parseDay("2027-02-28"),
  });
});

test("dívida recebida em partes só fecha quando o total chega", () => {
  const now = new Date();
  const debt = {
    kind: "receivable",
    amount: 0.3,
    paidAmount: 0.1,
    dueDate: parseDay("2027-01-31"),
    dueDay: 31,
    recurrence: null,
  };
  assert.equal(remainingAmount(debt), 0.2);
  assert.deepEqual(settle(debt, 0.1, now), { paidAmount: 0.2 });
  assert.deepEqual(settle(debt, 0.2, now), { paidAmount: 0.3, settledAt: now });
});

test("a mensagem abre no WhatsApp com o texto pronto", () => {
  assert.equal(
    whatsappLink("+5585999999999", "Oi, Zé & cia"),
    "https://wa.me/5585999999999?text=Oi%2C%20Z%C3%A9%20%26%20cia",
  );
  assert.equal(whatsappLink(null, "Oi"), "https://wa.me/?text=Oi");
});

test("a recusa vale mais que o aceite, e só o email confirmado conta", () => {
  const none = {
    whatsapp: null,
    email: null,
    sms: null,
    call: null,
    acceptedAt: null,
    declinedAt: null,
  };
  const now = new Date();
  assert.equal(inviteStatus(none), "invited");
  assert.equal(inviteStatus({ ...none, email: "a@b.c" }), "pending");
  const accepted = { ...none, email: "a@b.c", acceptedAt: now };
  assert.equal(inviteStatus({ ...none, sms: "+5585999990000" }), "pending");
  assert.equal(inviteStatus(accepted), "accepted");
  assert.equal(inviteStatus({ ...accepted, declinedAt: now }), "declined");
});

test("o nome de quem convida não leva links nem fica comprido", () => {
  const name = (firstName: string | null, lastName: string | null = null) =>
    inviterName({ firstName, lastName });
  assert.equal(name("João", "D'Ávila-Melo"), "João D'Ávila-Melo");
  assert.equal(name("https://golpe.com/x", "<b>"), "httpsgolpecomx b");
  assert.equal(name("a".repeat(60)).length, 40);
  assert.equal(name(null), "");
});

test("a ligação para outra pessoa só sai das 9h às 20h", () => {
  assert.equal(dueHour("sms", 8), 8);
  assert.equal(dueHour("call", 8), -1);
  assert.equal(dueHour("call", 9), 9);
  assert.equal(dueHour("call", 15), 15);
  // a marcada para as 21h sai na última hora permitida
  assert.equal(dueHour("call", 20) >= 21, true);
  assert.equal(dueHour("call", 21), -1);
});
