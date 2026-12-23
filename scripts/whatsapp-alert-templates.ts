// Mostra a situação dos templates de aviso de orçamento na Twilio e, com
// --enviar, cria os que faltam e pede a aprovação da Meta. Pode ser repetido:
// só mexe no que ainda não foi enviado.
import "dotenv/config";
import { ALERT_LANGUAGES } from "../src/lib/alert-languages";
import {
  createAlertTemplate,
  listAlertTemplates,
  submitAlertTemplate,
} from "../src/lib/alert-templates";

async function main() {
  const { TWILIO_ACCOUNT_SID: accountSid, TWILIO_AUTH_TOKEN: authToken } =
    process.env;
  if (!accountSid || !authToken)
    throw new Error("Defina TWILIO_ACCOUNT_SID e TWILIO_AUTH_TOKEN no .env.");
  const credentials = { accountSid, authToken };
  const submit = process.argv.includes("--enviar");

  const templates = await listAlertTemplates(credentials);
  const totals = new Map<string, number>();
  for (const language of ALERT_LANGUAGES) {
    const existing = templates.get(language);
    let status = existing?.status ?? "não criado";
    if (submit && (!existing || existing.status === "unsubmitted")) {
      try {
        const sid =
          existing?.sid ?? (await createAlertTemplate(credentials, language));
        status = await submitAlertTemplate(credentials, language, sid);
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
    "\n" +
      Array.from(totals, ([status, count]) => `${status}: ${count}`).join(", "),
  );
  if (!submit)
    console.log("Para criar e enviar: pnpm whatsapp:templates --enviar");
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
