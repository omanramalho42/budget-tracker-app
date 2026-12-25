import { getTranslations } from "next-intl/server";
import Link from "next/link";

export async function generateMetadata() {
  const t = await getTranslations("TermsPage");
  return { title: `${t("title")} | Budget Tracker` };
}

export default async function TermsPage() {
  const t = await getTranslations("TermsPage");
  return (
    <article className="grid gap-5 rounded-3xl border border-[#413664] bg-[#16132b] p-6 text-sm leading-relaxed sm:p-8">
      <header>
        <h1 className="text-3xl font-bold tracking-tight">{t("title")}</h1>
        <p className="mt-2 text-[#c4badb]">{t("version")}</p>
      </header>
      <section>
        <h2 className="mb-1 text-base font-semibold">{t("usageTitle")}</h2>
        <p>{t("usage")}</p>
      </section>
      <section>
        <h2 className="mb-1 text-base font-semibold">{t("accountTitle")}</h2>
        <p>{t("account")}</p>
      </section>
      <section>
        <h2 className="mb-1 text-base font-semibold">
          {t("integrationsTitle")}
        </h2>
        <p>{t("integrations")}</p>
      </section>
      <section>
        <h2 className="mb-1 text-base font-semibold">{t("dataTitle")}</h2>
        <p>{t("data")}</p>
      </section>
      <section>
        <h2 className="mb-1 text-base font-semibold">{t("listTitle")}</h2>
        <p>{t("list")}</p>
      </section>
      <section>
        <h2 className="mb-1 text-base font-semibold">{t("changesTitle")}</h2>
        <p>{t("changes")}</p>
      </section>
      <Link
        className="text-violet-300 underline underline-offset-4"
        href="/sign-up"
      >
        {t("backToSignUp")}
      </Link>
    </article>
  );
}
