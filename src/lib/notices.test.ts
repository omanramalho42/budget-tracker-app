import assert from "node:assert/strict";
import test from "node:test";

import { readPaid } from "./bill-paid-text";
import {
  chooseNoticeTemplate,
  createNoticeTemplate,
  noticeText,
  parseNoticeData,
  type NoticeData,
} from "./notices";

const summary: NoticeData = {
  type: "summary",
  day: "2026-12-24",
  count: 3,
  totals: [{ currency: "BRL", amount: 1120.5 }],
};
const item = {
  kind: "payable",
  stage: "due",
  title: "Luz",
  amount: 98.4,
  currency: "BRL",
  dueDate: "2026-12-25",
} as const;
const reminder: Extract<NoticeData, { type: "reminder" }> = {
  type: "reminder",
  items: [
    item,
    {
      ...item,
      kind: "receivable",
      stage: "late",
      title: "João",
      dueDate: "2026-12-20",
    },
  ],
};

test("o resumo leva a quantidade e o total no idioma dos avisos", () => {
  assert.equal(
    noticeText(summary, "pt_BR").message,
    "Budget Tracker: Resumo de gastos de 24/12/2026. Despesas: 3. Total: R$ 1.120,50. Abra o app para ver os detalhes.",
  );
  assert.match(
    noticeText(summary, "ja").message,
    /Expenses: 3\. Total: R\$ 1\.120,50/,
  );
  assert.equal(noticeText(summary, "pt_BR").text, null);
});

test("o lembrete detalha por email e SMS, e não expõe nada no push", () => {
  const { message, text } = noticeText(reminder, "pt_BR");
  assert.equal(
    message,
    "Budget Tracker: Pagar Luz: R$ 98,40, vence hoje. Receber de João: R$ 98,40, era para 20/12/2026.",
  );
  assert.doesNotMatch(text!, /Luz|João|98/);
  const many = noticeText(
    { type: "reminder", items: Array(5).fill(item) },
    "es",
  );
  assert.match(many.message, /Y 2 más en la app\.$/);
});

test("usa o modelo próprio aprovado e, sem ele, o geral", () => {
  const notice = noticeText(summary, "pt_BR");
  const [name] = notice.template.names;
  const own = chooseNoticeTemplate(
    new Map([[name, { sid: "HX1", status: "approved" }]]),
    notice,
    "HXgeral",
  );
  assert.equal(own?.contentSid, "HX1");
  assert.deepEqual(JSON.parse(own!.contentVariables!), {
    "1": "24/12/2026",
    "2": "3",
    "3": "R$ 1.120,50",
  });
  const pending = new Map([[name, { sid: "HX1", status: "pending" }]]);
  const general = chooseNoticeTemplate(pending, notice, "HXgeral");
  assert.equal(JSON.parse(general!.contentVariables!)["2"], notice.message);
  assert.equal(chooseNoticeTemplate(pending, notice), null);
});

test("só um lembrete apenas de contas a pagar leva o botão", () => {
  const namesOf = (items: (typeof reminder)["items"]) =>
    noticeText({ type: "reminder", items }, "pt_BR").template.names.length;
  assert.equal(namesOf([item]), 2);
  assert.equal(namesOf(reminder.items), 1);
});

test("cada variável do modelo tem exemplo, e nenhuma fica na ponta", async (t) => {
  const sent: {
    variables?: object;
    types: Record<string, { body: string; actions?: { title: string }[] }>;
  }[] = [];
  t.mock.method(globalThis, "fetch", async (_: string, init: RequestInit) => {
    sent.push(JSON.parse(init.body as string));
    return Response.json({ sid: "HX1" });
  });
  for (const language of ["pt", "en", "es"] as const)
    for (const type of ["reminder", "bill", "summary"] as const)
      await createNoticeTemplate(
        { accountSid: "AC", authToken: "x" },
        type,
        language,
      );
  for (const { variables, types } of sent) {
    const [{ body, actions = [] }] = Object.values(types);
    for (const { title } of actions) assert.ok(readPaid(title, []), title);
    const used = Array.from(
      body.matchAll(/\{\{(\d)\}\}/g),
      ([, index]) => index,
    );
    assert.deepEqual(used, Object.keys(variables ?? {}));
    assert.doesNotMatch(body, /^\{\{|\}\}\.?$|\n/);
  }
});

test("avisos antigos, sem valores, continuam com o texto geral", () => {
  assert.equal(parseNoticeData(null), null);
  assert.deepEqual(
    parseNoticeData(JSON.parse(JSON.stringify(summary))),
    summary,
  );
});
