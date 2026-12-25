// Contas a pagar e valores a receber. É cálculo puro (sem rede nem banco), para
// poder ser testado e usado na tela. As datas são dias, em meia-noite UTC.
import { GetFormatterForCurrency } from "@/lib/helpers";

export const REMINDER_KINDS = ["payable", "receivable"] as const;
export type ReminderKind = (typeof REMINDER_KINDS)[number];

export const RECURRENCES = ["WEEKLY", "MONTHLY", "YEARLY"] as const;
export type Recurrence = (typeof RECURRENCES)[number];

/** Quantos dias antes avisar; 0 avisa só no dia. */
export const DAYS_BEFORE = [0, 1, 3, 7] as const;

/** Horas em que um lembrete pode sair. */
export const REMINDER_HOURS = Array.from({ length: 14 }, (_, i) => i + 8);

export const formatHour = (hour: number) =>
  `${String(hour).padStart(2, "0")}:00`;

/**
 * Hora do aviso ao dono do lembrete. Quando outra pessoa deve, ele sabe uma hora
 * antes dela e pode marcar como recebido.
 */
const ownerHour = ({ kind, hour }: { kind: string; hour: number }) =>
  kind === "receivable" ? hour - 1 : hour;

const STAGES = ["before", "due", "late"] as const;
export type ReminderStage = (typeof STAGES)[number];

/** Um atraso mais antigo que isso não gera mais aviso. */
const MAX_LATE_DAYS = 30;
const DAY_MS = 86_400_000;

/** Fuso dos avisos, o mesmo do resumo diário. */
export const REMINDER_TIME_ZONE = "America/Fortaleza";

export const parseDay = (day: string) => new Date(`${day}T00:00:00Z`);
export const formatDay = (date: Date) => date.toISOString().slice(0, 10);

/** Hoje, em AAAA-MM-DD. */
export const todayIn = (timeZone: string, now = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone }).format(now);

/** Hora cheia de agora, de 0 a 23. */
export const hourIn = (timeZone: string, now = new Date()) =>
  Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone,
      hour: "2-digit",
      hourCycle: "h23",
    }).format(now),
  );

/** Dia de hoje no aparelho de quem usa o app. */
export const localToday = () =>
  todayIn(Intl.DateTimeFormat().resolvedOptions().timeZone);

/** Chave da consulta dos lembretes na tela. */
export const remindersKey = ["reminders"] as const;

export const daysUntil = (due: Date, today: Date) =>
  Math.round((due.getTime() - today.getTime()) / DAY_MS);

/** Próximo vencimento. `dueDay` faz o dia 31 voltar depois de um mês curto. */
export function nextDueDate(due: Date, recurrence: Recurrence, dueDay: number) {
  if (recurrence === "WEEKLY") return new Date(due.getTime() + 7 * DAY_MS);
  const year = due.getUTCFullYear();
  const month = due.getUTCMonth() + (recurrence === "MONTHLY" ? 1 : 12);
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(dueDay, lastDay)));
}

/**
 * Aviso que cabe agora, ou nulo se não há nenhum ou se ele já foi dado. O do dia
 * e o de atraso saem mesmo depois da hora, para um lembrete criado mais tarde.
 */
export function pendingStage(
  reminder: {
    kind: string;
    hour: number;
    dueDate: Date;
    daysBefore: number;
    notifiedStage: string | null;
  },
  today: Date,
  hour: number,
): ReminderStage | null {
  const days = daysUntil(reminder.dueDate, today);
  if (days > reminder.daysBefore || days < -MAX_LATE_DAYS) return null;
  const stage = days > 0 ? "before" : days === 0 ? "due" : "late";
  const due = ownerHour(reminder);
  if (stage === "before" ? hour !== due : hour < due) return null;
  return stage === reminder.notifiedStage ? null : stage;
}

const toCents = (value: number) => Math.round(value * 100);

export const remainingAmount = ({
  amount,
  paidAmount,
}: {
  amount: number;
  paidAmount: number;
}) => Math.max(0, toCents(amount) - toCents(paidAmount)) / 100;

/**
 * O que muda no lembrete depois de um pagamento. Uma conta fica paga com
 * qualquer valor, porque o da luz muda todo mês; uma dívida, só quando o total
 * chega. Se repete, passa para o próximo vencimento.
 */
export function settle(
  reminder: {
    kind: string;
    amount: number;
    paidAmount: number;
    dueDate: Date;
    dueDay: number;
    recurrence: string | null;
  },
  payment: number,
  now: Date,
) {
  if (
    reminder.kind === "receivable" &&
    toCents(payment) < toCents(remainingAmount(reminder))
  )
    return {
      paidAmount: (toCents(reminder.paidAmount) + toCents(payment)) / 100,
    };
  const recurrence = RECURRENCES.find((item) => item === reminder.recurrence);
  return recurrence
    ? {
        paidAmount: 0,
        notifiedStage: null,
        dueDate: nextDueDate(reminder.dueDate, recurrence, reminder.dueDay),
      }
    : {
        paidAmount: (toCents(reminder.paidAmount) + toCents(payment)) / 100,
        settledAt: now,
      };
}

/** Conversa no WhatsApp da própria pessoa, com o texto pronto para revisar. */
export const whatsappLink = (phone: string | null, text: string) =>
  `https://wa.me/${(phone ?? "").replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;

export const formatMoney = (amount: number, currency: string) =>
  // o espaço da moeda não quebra linha, e alguns SMS não o reconhecem
  GetFormatterForCurrency(currency).format(amount).replace(/\s/g, " ");

/** Cobranças ao mesmo tempo. As pausadas e as já recebidas não contam. */
export const MAX_RECEIVABLES = 5;

/** Por onde quem deve pode aceitar e receber o lembrete. */
export const DEBTOR_CHANNELS = ["whatsapp", "email", "sms", "call"] as const;
export type DebtorChannel = (typeof DEBTOR_CHANNELS)[number];

/** O Monny só liga para outra pessoa a partir das 9h e até as 20h. */
export const DEBTOR_CALL_HOURS = { from: 9, until: 20 } as const;

/**
 * Até que hora combinada o lembrete já é devido às `hour` horas. A ligação
 * marcada para antes ou depois do horário permitido sai no limite dele.
 */
export const dueHour = (channel: DebtorChannel, hour: number) => {
  if (channel !== "call") return hour;
  const { from, until } = DEBTOR_CALL_HOURS;
  if (hour < from || hour > until) return -1;
  return hour === until ? 23 : hour;
};

/** Canal escolhido por quem deve; vazio antes de informar um contato. */
export const inviteChannel = (
  invite: Record<DebtorChannel, string | null>,
): DebtorChannel | null =>
  DEBTOR_CHANNELS.find((channel) => invite[channel]) ?? null;

/** Situação do convite para quem deve receber lembretes. */
export type InviteStatus = "invited" | "pending" | "accepted" | "declined";

export const inviteStatus = (
  invite: Record<DebtorChannel, string | null> & {
    acceptedAt: Date | null;
    declinedAt: Date | null;
  },
): InviteStatus =>
  invite.declinedAt
    ? "declined"
    : invite.acceptedAt
      ? "accepted"
      : inviteChannel(invite)
        ? "pending"
        : "invited";

/**
 * Nome de quem convida, para mostrar a outra pessoa. Só letras: um endereço de
 * site no nome viraria link no email.
 */
export const inviterName = (user: {
  firstName: string | null;
  lastName: string | null;
}) =>
  [user.firstName, user.lastName]
    .filter(Boolean)
    .join(" ")
    .replace(/[^\p{L}\p{M}\s'-]/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 40)
    .trim();
