// Lembretes e resumo diário fora do app: o texto de cada canal e os modelos do
// WhatsApp. Sem 'server-only' porque `pnpm whatsapp:templates` usa este arquivo.
import { z } from "zod";

import { LANGUAGES, type Language } from "@/i18n/config";
import type { AlertLanguage } from "@/lib/alert-languages";
import {
  twilioContent,
  type AlertTemplate,
  type TwilioCredentials,
} from "@/lib/alert-templates";
import { formatMoney, parseDay } from "@/lib/reminders";
import { socialNoticeData, socialNoticeText } from "@/lib/social-notices";

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

/** Guardado em `BudgetNotification.data`. */
const noticeData = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("reminder"),
    items: z
      .array(
        z.object({
          kind: z.enum(["payable", "receivable"]),
          stage: z.enum(["before", "due", "late"]),
          title: z.string(),
          amount: z.number(),
          currency: z.string(),
          dueDate: day,
        }),
      )
      .min(1),
  }),
  // quem deve avisou que pagou; falta o dono do lembrete confirmar
  z.object({
    type: z.literal("paid"),
    title: z.string(),
    amount: z.number(),
    currency: z.string(),
  }),
  // pergunta mensal sobre o que está na lista de desejos
  z.object({ type: z.literal("wish"), items: z.array(z.string()).min(1) }),
  // amigos, cofrinho em conjunto e contas divididas
  socialNoticeData,
  z.object({
    type: z.literal("summary"),
    day,
    count: z.number(),
    totals: z
      .array(z.object({ currency: z.string(), amount: z.number() }))
      .min(1),
  }),
]);
export type NoticeData = z.infer<typeof noticeData>;
export type ReminderNoticeItem = Extract<
  NoticeData,
  { type: "reminder" }
>["items"][number];

export const parseNoticeData = (value: unknown) =>
  noticeData.safeParse(value).data ?? null;

type ItemText = (item: {
  title: string;
  amount: string;
  date: string;
}) => string;
type Texts = {
  reminder: {
    title: string;
    /** Para a tela bloqueada e o WhatsApp, sem nomes nem valores. */
    generic: string;
    items: Record<
      "payable" | "receivable",
      Record<"before" | "due" | "late", ItemText>
    >;
    more: (count: number) => string;
  };
  /** Lembrete só de contas a pagar, com o botão que registra o pagamento. */
  bill: { body: string; button: string };
  paid: {
    title: string;
    /** Para a tela bloqueada, sem o valor. */
    push: (title: string) => string;
    body: (item: { title: string; amount: string }) => string;
  };
  wish: {
    title: string;
    one: (title: string) => string;
    /** `titles` já vem com "e" antes do último. */
    many: (titles: string) => string;
  };
  summary: {
    title: string;
    /** {{1}} é o dia, {{2}} a quantidade de despesas e {{3}} o total. */
    body: string;
    sample: [string, string, string];
  };
};

const TEXTS: Record<Language, Texts> = {
  pt: {
    reminder: {
      title: "Lembrete de contas",
      generic:
        "Você tem um lembrete de pagamento ou recebimento. Abra o app para ver os detalhes.",
      items: {
        payable: {
          before: ({ title, amount, date }) =>
            `Pagar ${title}: ${amount}, vence em ${date}.`,
          due: ({ title, amount }) => `Pagar ${title}: ${amount}, vence hoje.`,
          late: ({ title, amount, date }) =>
            `Pagar ${title}: ${amount}, venceu em ${date}.`,
        },
        receivable: {
          before: ({ title, amount, date }) =>
            `Receber de ${title}: ${amount}, combinado para ${date}.`,
          due: ({ title, amount }) =>
            `Receber de ${title}: ${amount}, combinado para hoje.`,
          late: ({ title, amount, date }) =>
            `Receber de ${title}: ${amount}, era para ${date}.`,
        },
      },
      more: (count) => `E mais ${count} no app.`,
    },
    bill: {
      body: "Você tem uma conta a pagar. Se já pagou, toque no botão para registrar. Os detalhes estão no app.",
      button: "Já paguei",
    },
    paid: {
      title: "Confirme um recebimento",
      push: (title) =>
        `${title} avisou que já resolveu o combinado com você. Abra o app para confirmar.`,
      body: ({ title, amount }) =>
        `${title} avisou que já pagou ${amount}. Confira se o valor chegou e confirme no app.`,
    },
    wish: {
      title: "E aí, comprou ou desistiu?",
      one: (title) =>
        `Como ficou "${title}"? Diga no app se você comprou, se desistiu ou se quer que eu pare de perguntar.`,
      many: (titles) =>
        `Como ficaram ${titles}? Diga no app o que você comprou, do que desistiu e o que não quer mais que eu pergunte.`,
    },
    summary: {
      title: "Resumo diário de gastos",
      body: "Budget Tracker: Resumo de gastos de {{1}}. Despesas: {{2}}. Total: {{3}}. Abra o app para ver os detalhes.",
      sample: ["24/12/2026", "3", "R$ 120,50"],
    },
  },
  en: {
    reminder: {
      title: "Bills reminder",
      generic:
        "You have a reminder about money to pay or receive. Open the app to see the details.",
      items: {
        payable: {
          before: ({ title, amount, date }) =>
            `Pay ${title}: ${amount}, due on ${date}.`,
          due: ({ title, amount }) => `Pay ${title}: ${amount}, due today.`,
          late: ({ title, amount, date }) =>
            `Pay ${title}: ${amount}, was due on ${date}.`,
        },
        receivable: {
          before: ({ title, amount, date }) =>
            `Receive from ${title}: ${amount}, agreed for ${date}.`,
          due: ({ title, amount }) =>
            `Receive from ${title}: ${amount}, agreed for today.`,
          late: ({ title, amount, date }) =>
            `Receive from ${title}: ${amount}, was agreed for ${date}.`,
        },
      },
      more: (count) => `Plus ${count} more in the app.`,
    },
    bill: {
      body: "You have a bill to pay. If you have already paid it, tap the button to record it. The details are in the app.",
      button: "I have paid",
    },
    paid: {
      title: "Confirm a payment",
      push: (title) =>
        `${title} says they have settled the agreement with you. Open the app to confirm.`,
      body: ({ title, amount }) =>
        `${title} says they have paid ${amount}. Check that the money arrived and confirm it in the app.`,
    },
    wish: {
      title: "So, did you buy it?",
      one: (title) =>
        `What happened with "${title}"? Tell me in the app if you bought it, gave up on it or want me to stop asking.`,
      many: (titles) =>
        `What happened with ${titles}? Tell me in the app what you bought, what you gave up on and what I should stop asking about.`,
    },
    summary: {
      title: "Daily spending summary",
      body: "Budget Tracker: Spending summary for {{1}}. Expenses: {{2}}. Total: {{3}}. Open the app to see the details.",
      sample: ["12/24/2026", "3", "$120.50"],
    },
  },
  es: {
    reminder: {
      title: "Recordatorio de cuentas",
      generic:
        "Tienes un recordatorio de dinero por pagar o recibir. Abre la app para ver los detalles.",
      items: {
        payable: {
          before: ({ title, amount, date }) =>
            `Pagar ${title}: ${amount}, vence el ${date}.`,
          due: ({ title, amount }) => `Pagar ${title}: ${amount}, vence hoy.`,
          late: ({ title, amount, date }) =>
            `Pagar ${title}: ${amount}, venció el ${date}.`,
        },
        receivable: {
          before: ({ title, amount, date }) =>
            `Recibir de ${title}: ${amount}, acordado para el ${date}.`,
          due: ({ title, amount }) =>
            `Recibir de ${title}: ${amount}, acordado para hoy.`,
          late: ({ title, amount, date }) =>
            `Recibir de ${title}: ${amount}, era para el ${date}.`,
        },
      },
      more: (count) => `Y ${count} más en la app.`,
    },
    bill: {
      body: "Tienes una cuenta por pagar. Si ya la pagaste, toca el botón para registrarla. Los detalles están en la app.",
      button: "Ya pagué",
    },
    paid: {
      title: "Confirma un cobro",
      push: (title) =>
        `${title} avisó que ya resolvió el acuerdo contigo. Abre la app para confirmar.`,
      body: ({ title, amount }) =>
        `${title} avisó que ya pagó ${amount}. Comprueba que el dinero llegó y confírmalo en la app.`,
    },
    wish: {
      title: "¿Y entonces, lo compraste?",
      one: (title) =>
        `¿Qué pasó con "${title}"? Dime en la app si lo compraste, si desististe o si quieres que deje de preguntar.`,
      many: (titles) =>
        `¿Qué pasó con ${titles}? Dime en la app qué compraste, de qué desististe y qué no quieres que pregunte más.`,
    },
    summary: {
      title: "Resumen diario de gastos",
      body: "Budget Tracker: Resumen de gastos del {{1}}. Gastos: {{2}}. Total: {{3}}. Abre la app para ver los detalles.",
      sample: ["24/12/2026", "3", "$120,50"],
    },
  },
};

/** Nos idiomas sem tradução própria, o aviso vai em inglês. */
export function noticeLanguage(language: AlertLanguage): Language {
  const base = language.split("_")[0];
  return base === "pt" || base === "es" ? base : "en";
}

const fill = (body: string, values: readonly string[]) =>
  body.replace(/\{\{(\d)\}\}/g, (_, index) => values[Number(index) - 1]);

const formatDate = (value: string, locale: string) =>
  new Intl.DateTimeFormat(locale, {
    dateStyle: "short",
    timeZone: "UTC",
  }).format(parseDay(value));

/** Um SMS longo é cobrado em partes: os primeiros bastam. */
const MAX_ITEMS = 3;

/** Frases do lembrete, uma por conta. */
export function reminderDetail(
  items: ReminderNoticeItem[],
  language: Language,
  locale: string,
  limit = items.length,
) {
  const texts = TEXTS[language].reminder;
  const lines = items.slice(0, limit).map((item) =>
    texts.items[item.kind][item.stage]({
      title: item.title,
      amount: formatMoney(item.amount, item.currency),
      date: formatDate(item.dueDate, locale),
    }),
  );
  if (items.length > limit) lines.push(texts.more(items.length - limit));
  return { title: texts.title, message: lines.join(" ") };
}

export function paidDetail(
  { title, amount, currency }: Extract<NoticeData, { type: "paid" }>,
  language: Language,
) {
  const texts = TEXTS[language].paid;
  return {
    title: texts.title,
    message: texts.body({ title, amount: formatMoney(amount, currency) }),
  };
}

/** Pergunta sobre os desejos, pelos nomes; muitos viram "e mais 2". */
export function wishDetail(
  items: string[],
  language: Language,
  locale: string,
) {
  const texts = TEXTS[language].wish;
  const short = items.map((title) =>
    title.length > 60 ? `${title.slice(0, 59).trimEnd()}…` : title,
  );
  if (short.length === 1)
    return { title: texts.title, message: texts.one(short[0]) };
  const extra = short.length - MAX_ITEMS;
  const names = short.slice(0, MAX_ITEMS).map((title) => `"${title}"`);
  const list = new Intl.ListFormat(locale).format([
    ...names,
    ...(extra > 0 ? [`+${extra}`] : []),
  ]);
  return { title: texts.title, message: texts.many(list) };
}

/** Texto de cada canal no idioma dos avisos da pessoa. */
export function noticeText(data: NoticeData, alertLanguage: AlertLanguage) {
  const language = noticeLanguage(alertLanguage);
  const locale = language === "en" ? "en" : alertLanguage.replace("_", "-");
  if (data.type === "reminder") {
    const { generic } = TEXTS[language].reminder;
    const { title, message } = reminderDetail(
      data.items,
      language,
      locale,
      MAX_ITEMS,
    );
    return {
      title,
      // o push aparece na tela bloqueada
      text: generic,
      message: `Budget Tracker: ${message}`,
      template: {
        names: [
          ...(data.items.every(({ kind }) => kind === "payable")
            ? [noticeTemplateName("bill", language)]
            : []),
          noticeTemplateName("reminder", language),
        ],
      },
    };
  }
  if (data.type === "paid") {
    const { title, message } = paidDetail(data, language);
    return {
      title,
      text: TEXTS[language].paid.push(data.title),
      message: `Budget Tracker: ${message}`,
      // o modelo do lembrete já fala de um recebimento para ver no app
      template: { names: [noticeTemplateName("reminder", language)] },
    };
  }
  if (data.type === "wish") {
    const { title, message } = wishDetail(data.items, language, locale);
    return {
      title,
      text: message,
      message: `Budget Tracker: ${message}`,
      // sem modelo próprio: no WhatsApp, só sai com o modelo geral
      template: { names: [] },
    };
  }
  if (data.type === "social") {
    const { title, message, push } = socialNoticeText(data, language);
    return {
      title,
      text: push,
      message: `Budget Tracker: ${message}`,
      template: { names: [] },
    };
  }
  const { title, body } = TEXTS[language].summary;
  const values = [
    formatDate(data.day, locale),
    String(data.count),
    data.totals
      .map(({ amount, currency }) => formatMoney(amount, currency))
      .join(" + "),
  ];
  return {
    title,
    text: null,
    message: fill(body, values),
    template: {
      names: [noticeTemplateName("summary", language)],
      contentVariables: JSON.stringify(
        Object.fromEntries(values.map((value, index) => [index + 1, value])),
      ),
    },
  };
}

export const NOTICE_TEMPLATES = ["reminder", "bill", "summary"] as const;
export type NoticeTemplate = (typeof NOTICE_TEMPLATES)[number];

/** Mudar o texto exige um modelo novo: suba a versão aqui. */
export const noticeTemplateName = (type: NoticeTemplate, language: Language) =>
  ({
    reminder: `budget_tracker_reminder_v1_${language}`,
    bill: `budget_tracker_bill_reminder_v1_${language}`,
    summary: `budget_tracker_daily_summary_v1_${language}`,
  })[type];

/** O que chega de volta quando a pessoa toca no botão do lembrete. */
export const BILL_PAID = "bill_paid";

export const NOTICE_TEMPLATE_NAMES = NOTICE_TEMPLATES.flatMap((type) =>
  LANGUAGES.map((language) => noticeTemplateName(type, language)),
);

export async function createNoticeTemplate(
  credentials: TwilioCredentials,
  type: NoticeTemplate,
  language: Language,
) {
  const { reminder, bill, summary } = TEXTS[language];
  const { sid } = await twilioContent<{ sid: string }>(
    credentials,
    "https://content.twilio.com/v1/Content",
    {
      friendly_name: noticeTemplateName(type, language),
      language: language === "pt" ? "pt_BR" : language,
      // a Meta analisa o modelo com exemplos no lugar das variáveis
      ...(type === "summary" && {
        variables: Object.fromEntries(
          summary.sample.map((value, index) => [index + 1, value]),
        ),
      }),
      types:
        type === "bill"
          ? {
              "twilio/quick-reply": {
                body: `Budget Tracker: ${bill.body}`,
                actions: [{ title: bill.button, id: BILL_PAID }],
              },
            }
          : {
              "twilio/text": {
                body:
                  type === "summary"
                    ? summary.body
                    : `Budget Tracker: ${reminder.generic}`,
              },
            },
    },
  );
  return sid;
}

export async function submitNoticeTemplate(
  credentials: TwilioCredentials,
  type: NoticeTemplate,
  language: Language,
  sid: string,
) {
  const { status } = await twilioContent<{ status: string }>(
    credentials,
    `https://content.twilio.com/v1/Content/${sid}/ApprovalRequests/whatsapp`,
    { name: noticeTemplateName(type, language), category: "UTILITY" },
  );
  return status;
}

/** O primeiro modelo próprio aprovado; senão o geral, que leva o texto nas variáveis. */
export function chooseNoticeTemplate(
  templates: ReadonlyMap<string, AlertTemplate>,
  notice: ReturnType<typeof noticeText>,
  generalSid?: string,
): { contentSid: string; contentVariables?: string } | null {
  const { names, ...variables } = notice.template;
  const own = names
    .map((name) => templates.get(name))
    .find((template) => template?.status === "approved");
  if (own) return { contentSid: own.sid, ...variables };
  return generalSid
    ? {
        contentSid: generalSid,
        contentVariables: JSON.stringify({
          "1": notice.title,
          "2": notice.message,
        }),
      }
    : null;
}
