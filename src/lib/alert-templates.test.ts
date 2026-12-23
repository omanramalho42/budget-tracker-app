import assert from "node:assert/strict";
import test from "node:test";

import {
  ALERT_LANGUAGES,
  alertLanguageFor,
  alertText,
  isAlertLanguage,
} from "./alert-languages";
import {
  alertTemplateName,
  chooseAlertTemplate,
  listAlertTemplates,
  type AlertTemplate,
} from "./alert-templates";

const general = "HX" + "0".repeat(32);

test("cada idioma tem texto próprio, nas regras da Meta", () => {
  const messages = ALERT_LANGUAGES.map((code) => alertText(code).message);
  assert.equal(new Set(messages).size, ALERT_LANGUAGES.length);
  for (const code of ALERT_LANGUAGES) {
    assert.match(alertTemplateName(code), /^[a-z0-9_]+$/);
    const { title, message } = alertText(code);
    assert.ok(title);
    assert.doesNotMatch(message, /[\n\t{}]| {4}/);
  }
});

test("sem escolha, os avisos seguem o idioma do app", () => {
  assert.equal(alertLanguageFor({ language: "pt", country: "BR" }), "pt_BR");
  assert.equal(alertLanguageFor({ language: "pt", country: "PT" }), "pt_PT");
  assert.equal(alertLanguageFor({ language: "es", country: "MX" }), "es");
  assert.equal(isAlertLanguage("toString"), false);
});

test("usa o template aprovado do idioma e, sem ele, os substitutos", () => {
  const templates = new Map<"fr" | "de" | "en", AlertTemplate>([
    ["fr", { sid: "HXfr", status: "approved" }],
    ["de", { sid: "HXde", status: "pending" }],
    ["en", { sid: "HXen", status: "approved" }],
  ]);
  assert.deepEqual(chooseAlertTemplate(templates, "fr", general), {
    contentSid: "HXfr",
  });
  const withGeneral = chooseAlertTemplate(templates, "de", general);
  assert.equal(withGeneral?.contentSid, general);
  assert.deepEqual(JSON.parse(withGeneral!.contentVariables!), {
    "1": alertText("de").title,
    "2": alertText("de").message,
  });
  assert.deepEqual(chooseAlertTemplate(templates, "de"), {
    contentSid: "HXen",
  });
  assert.equal(chooseAlertTemplate(new Map(), "de"), null);
});

test("lê todas as páginas e prefere o template aprovado", async (t) => {
  const name = alertTemplateName("fr");
  const pages = [
    {
      contents: [
        {
          sid: "HX1",
          friendly_name: name,
          approval_requests: { status: "approved" },
        },
        { sid: "HX2", friendly_name: "outro" },
      ],
      meta: { next_page_url: "https://content.twilio.com/v1/p2" },
    },
    {
      contents: [
        {
          sid: "HX3",
          friendly_name: name,
          approval_requests: { status: "rejected" },
        },
        {
          sid: "HX4",
          friendly_name: alertTemplateName("ja"),
          approval_requests: null,
        },
      ],
      meta: { next_page_url: null },
    },
  ];
  t.mock.method(globalThis, "fetch", async () => Response.json(pages.shift()));
  const templates = await listAlertTemplates({
    accountSid: "AC",
    authToken: "x",
  });
  assert.deepEqual(Object.fromEntries(templates), {
    fr: { sid: "HX1", status: "approved" },
    ja: { sid: "HX4", status: "unsubmitted" },
  });
});
