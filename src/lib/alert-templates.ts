// Templates do WhatsApp para os avisos de orçamento, um por idioma, na Content
// API da Twilio. Sem 'server-only' porque o comando `pnpm whatsapp:templates`
// também usa este arquivo.
import {
  ALERT_LANGUAGES,
  alertText,
  type AlertLanguage,
} from "@/lib/alert-languages";

const API = "https://content.twilio.com/v1";

export type TwilioCredentials = { accountSid: string; authToken: string };
/** `unsubmitted`, `received`, `pending`, `approved`, `rejected`, `paused`… */
export type AlertTemplate = { sid: string; status: string };

/** Mudar o texto exige um template novo: suba a versão aqui. */
export const alertTemplateName = (language: AlertLanguage) =>
  `budget_tracker_budget_alert_v1_${language.toLowerCase()}`;

export async function twilioContent<T>(
  { accountSid, authToken }: TwilioCredentials,
  url: string,
  body?: object,
): Promise<T> {
  const response = await fetch(url, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString("base64")}`,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body && JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) {
    const error = (await response.json().catch(() => null)) as {
      message?: string;
    } | null;
    throw new Error(
      `Twilio respondeu ${response.status}${error?.message ? `: ${error.message}` : ""}`,
    );
  }
  return response.json() as Promise<T>;
}

/** Templates de aviso que já existem na conta, com a situação na Meta. */
export const listAlertTemplates = (credentials: TwilioCredentials) =>
  listTemplates(
    credentials,
    new Map(
      ALERT_LANGUAGES.map((language) => [alertTemplateName(language), language]),
    ),
  );

/** Os templates com esses nomes, pela chave dada a cada nome. */
export async function listTemplates<Key>(
  credentials: TwilioCredentials,
  names: ReadonlyMap<string, Key>,
) {
  const templates = new Map<Key, AlertTemplate>();
  let url: string | null = `${API}/ContentAndApprovals?PageSize=500`;
  while (url) {
    const page: {
      contents: {
        sid: string;
        friendly_name: string;
        approval_requests?: { status?: string } | null;
      }[];
      meta?: { next_page_url?: string | null };
    } = await twilioContent(credentials, url);
    for (const content of page.contents) {
      const key = names.get(content.friendly_name);
      if (key === undefined) continue;
      const status = content.approval_requests?.status ?? "unsubmitted";
      // com nomes repetidos, vale o aprovado
      if (templates.get(key)?.status !== "approved")
        templates.set(key, { sid: content.sid, status });
    }
    url = page.meta?.next_page_url ?? null;
  }
  return templates;
}

/** Cria o template do idioma. O texto é fixo: a Meta recusa um só de variáveis. */
export async function createAlertTemplate(
  credentials: TwilioCredentials,
  language: AlertLanguage,
) {
  const { sid } = await twilioContent<{ sid: string }>(
    credentials,
    `${API}/Content`,
    {
      friendly_name: alertTemplateName(language),
      language,
      types: { "twilio/text": { body: alertText(language).message } },
    },
  );
  return sid;
}

/** Envia o template para a aprovação da Meta. */
export async function submitAlertTemplate(
  credentials: TwilioCredentials,
  language: AlertLanguage,
  sid: string,
) {
  const { status } = await twilioContent<{ status: string }>(
    credentials,
    `${API}/Content/${sid}/ApprovalRequests/whatsapp`,
    { name: alertTemplateName(language), category: "UTILITY" },
  );
  return status;
}

/**
 * Template a usar para um idioma. Sem o dele aprovado, o template geral
 * (TWILIO_CONTENT_SID_BUDGET_ALERT) ainda leva o texto certo nas variáveis;
 * depois disso, resta o inglês ou o português. O resumo diário tem outro
 * assunto, então só o geral leva o texto dele; sem o geral, quem envia
 * deve pular o WhatsApp.
 */
export function chooseAlertTemplate(
  templates: Pick<ReadonlyMap<AlertLanguage, AlertTemplate>, "get">,
  language: AlertLanguage,
  generalSid?: string,
  summary?: { title: string; message: string },
): { contentSid: string; contentVariables?: string } | null {
  const approved = (code: AlertLanguage) => {
    const template = templates.get(code);
    return template?.status === "approved"
      ? { contentSid: template.sid }
      : null;
  };
  const own = approved(language);
  if (own && !(summary && generalSid)) return own;
  if (generalSid) {
    const { title, message } = summary ?? alertText(language);
    return {
      contentSid: generalSid,
      contentVariables: JSON.stringify({ "1": title, "2": message }),
    };
  }
  return approved("en") ?? approved("pt_BR");
}
