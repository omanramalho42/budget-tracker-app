// Mostra a situação dos templates do WhatsApp na Twilio (avisos de orçamento,
// lembretes, resumo diário e lista do ebook) e, com --enviar, cria os que faltam e pede a aprovação da
// Meta. Pode ser repetido: só mexe no que ainda não foi enviado.
import "dotenv/config";
import { LANGUAGES } from "../src/i18n/config";
import { ALERT_LANGUAGES } from "../src/lib/alert-languages";
import {
  createAlertTemplate,
  listAlertTemplates,
  listTemplates,
  submitAlertTemplate,
  type AlertTemplate,
  type TwilioCredentials,
} from "../src/lib/alert-templates";
import { appUrl } from "../src/lib/app-url";
import {
  createDebtorTemplate,
  debtorTemplateName,
  submitDebtorTemplate,
} from "../src/lib/debtor-messages";
import { leadFiles } from "../src/lib/lead-gifts";
import {
  createLeadTemplate,
  listLeadTemplates,
  submitLeadTemplate,
} from "../src/lib/lead-templates";
import {
  createNoticeTemplate,
  noticeTemplateName,
  submitNoticeTemplate,
} from "../src/lib/notices";

async function sync<Language extends string>(
  title: string,
  credentials: TwilioCredentials,
  languages: readonly Language[],
  actions: {
    list: (c: TwilioCredentials) => Promise<Map<Language, AlertTemplate>>;
    create: (c: TwilioCredentials, language: Language) => Promise<string>;
    submit: (
      c: TwilioCredentials,
      language: Language,
      sid: string,
    ) => Promise<string>;
  },
  submit: boolean,
) {
  const templates = await actions.list(credentials);
  const totals = new Map<string, number>();
  console.log(`\n${title}`);
  for (const language of languages) {
    const existing = templates.get(language);
    let status = existing?.status ?? "não criado";
    if (submit && (!existing || existing.status === "unsubmitted")) {
      try {
        const sid =
          existing?.sid ?? (await actions.create(credentials, language));
        status = await actions.submit(credentials, language, sid);
      } catch (error) {
        status = "falhou";
        console.error(`${language}: ${(error as Error).message}`);
        process.exitCode = 1;
      }
    }
    totals.set(status, (totals.get(status) ?? 0) + 1);
    console.log(`${language.padEnd(6)} ${status}`);
  }
  console.log(
    Array.from(totals, ([status, count]) => `${status}: ${count}`).join(", "),
  );
}

/** A Meta baixa o vídeo ao analisar o template: ele já precisa estar no ar. */
async function trailerIsPublic() {
  try {
    const url = appUrl(leadFiles.trailer);
    const { ok, headers } = await fetch(url, { method: "HEAD" });
    if (ok && headers.get("content-type")?.startsWith("video/")) return true;
    console.error(`\nO trailer ainda não está publicado em ${url}.`);
  } catch (error) {
    console.error(`\nNão foi possível abrir o trailer: ${(error as Error).message}`);
  }
  return false;
}

async function main() {
  const { TWILIO_ACCOUNT_SID: accountSid, TWILIO_AUTH_TOKEN: authToken } =
    process.env;
  if (!accountSid || !authToken)
    throw new Error("Defina TWILIO_ACCOUNT_SID e TWILIO_AUTH_TOKEN no .env.");
  const credentials = { accountSid, authToken };
  const submit = process.argv.includes("--enviar");

  await sync("Avisos de orçamento", credentials, ALERT_LANGUAGES, {
    list: listAlertTemplates,
    create: createAlertTemplate,
    submit: submitAlertTemplate,
  }, submit);
  for (const [title, type] of [
    ["Lembretes de contas", "reminder"],
    ["Contas a pagar, com botão", "bill"],
    ["Resumo diário de gastos", "summary"],
  ] as const)
    await sync(title, credentials, LANGUAGES, {
      list: (c) =>
        listTemplates(
          c,
          new Map(
            LANGUAGES.map((language) => [
              noticeTemplateName(type, language),
              language,
            ]),
          ),
        ),
      create: (c, language) => createNoticeTemplate(c, type, language),
      submit: (c, language, sid) =>
        submitNoticeTemplate(c, type, language, sid),
    }, submit);
  await sync("Lembretes a quem aceitou o convite", credentials, LANGUAGES, {
    list: (c) =>
      listTemplates(
        c,
        new Map(
          LANGUAGES.map((language) => [debtorTemplateName(language), language]),
        ),
      ),
    create: createDebtorTemplate,
    submit: submitDebtorTemplate,
  }, submit);
  const publicTrailer = !submit || (await trailerIsPublic());
  if (!publicTrailer) process.exitCode = 1;
  await sync("Lista do ebook", credentials, LANGUAGES, {
    list: listLeadTemplates,
    create: createLeadTemplate,
    submit: submitLeadTemplate,
  }, submit && publicTrailer);
  if (!submit)
    console.log("\nPara criar e enviar: pnpm whatsapp:templates --enviar");
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
