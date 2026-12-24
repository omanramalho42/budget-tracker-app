import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PageContainer, PageHeader } from "@/components/page-layout";
import { getNotificationUserId } from "@/lib/notifications";
import { getVapidConfig } from "@/lib/push-config";
import { prisma } from "@/lib/prisma";
import AccountSettings from "./account-settings";
import { AppearanceSettings } from "@/components/appearance-settings";
import { SubscriptionSettings } from "./subscription-settings";
import { plans, refundDeadline } from "@/lib/plan-catalog";
import { usedRefund } from "@/lib/stripe-billing";
import { NotificationChannels } from "./notification-channels";
import { alertLanguageOptions } from "@/lib/alert-languages";
import {
  smsSender,
  storedChannelPreferences,
  userAlertLanguage,
  verifiedNotificationContact,
  whatsappSender,
} from "@/lib/budget-delivery";
import { isMailConfigured } from "@/lib/nodemailer";

export default async function SettingsPage() {
  const t = await getTranslations("SettingsPage");
  const id = await getNotificationUserId();
  if (!id) redirect("/sign-in");
  const profile = await prisma.user.findUniqueOrThrow({
    where: { id },
    select: { firstName: true, lastName: true, clerkUserId: true },
  });
  const appearance = await prisma.userSettings.findUnique({
    where: { userId: id },
    select: { themeMode: true, accentColor: true },
  });
  const [preferences, alertLanguage, billing, contacts] = await Promise.all([
    storedChannelPreferences(id),
    userAlertLanguage(id),
    prisma.billingAccount.findUnique({ where: { userId: id } }),
    verifiedNotificationContact(profile.clerkUserId).catch(() => ({
      email: undefined,
      phone: undefined,
      whatsapp: undefined,
    })),
  ]);
  const smsConfigured = Boolean(smsSender());
  const whatsappConfigured = Boolean(
    await whatsappSender(alertLanguage.language),
  );
  const date = new Intl.DateTimeFormat(await getLocale(), {
    dateStyle: "medium",
    timeZone: "America/Fortaleza",
  });
  // Um reembolso que parou no meio pode ser concluído mesmo depois do prazo.
  const refunding =
    billing?.stripeSubscriptionId &&
    (await prisma.planSubscription.findFirst({
      where: { id: billing.stripeSubscriptionId, refundedAt: { not: null } },
      select: { id: true },
    }));
  const refundLimit = refunding
    ? billing.paidThrough
    : billing?.paidStartedAt &&
      !(await usedRefund(id, billing.stripeSubscriptionId)) &&
      refundDeadline(billing.paidStartedAt);
  const subscription = billing?.subscriptionStatus === "active" &&
    billing.plan &&
    billing.paidThrough &&
    billing.paidThrough > new Date() && {
      plan: plans[billing.plan].label,
      accessUntil: date.format(billing.paidThrough),
      refundUntil:
        refundLimit && refundLimit > new Date()
          ? date.format(refundLimit)
          : null,
      canceled: billing.cancelAtPeriodEnd,
    };
  return (
    <PageContainer data-tour="page">
      <div className="rounded-2xl border bg-card/40 p-4 sm:p-6">
        <PageHeader
          title={t("settings")}
          description={t("manageYourProfileAndAlerts")}
        />
        <div data-tour="settings-appearance"><AppearanceSettings themeMode={appearance?.themeMode ?? 'dark'} accentColor={appearance?.accentColor ?? 'purple'} /></div>
        <nav
          aria-label={t("settingsShortcuts")}
          className="mb-6 flex flex-wrap gap-2 text-sm font-semibold"
        >
          <a
            className="rounded-xl bg-primary/15 px-4 py-2 text-primary"
            href="#conta"
          >
            {t("account")}
          </a>
          <a
            className="rounded-xl bg-primary/10 px-4 py-2 text-primary"
            href="#notificacoes"
          >
            {t("notifications")}
          </a>
          {subscription && (
            <a
              className="rounded-xl bg-background px-4 py-2"
              href="#assinatura"
            >
              {t("subscription")}
            </a>
          )}
          <Link className="rounded-xl bg-background px-4 py-2" href="/planos">
            {t("plansAndCredits")}
          </Link>
        </nav>
        <AccountSettings
          profile={{
            firstName: profile.firstName,
            lastName: profile.lastName,
          }}
          publicKey={getVapidConfig()?.publicKey}
          channels={
            <NotificationChannels
              dailyExpenses={preferences?.dailyExpensesEnabled ?? false}
              language={alertLanguage.chosen}
              appLanguage={alertLanguage.appLanguage}
              languages={alertLanguageOptions(await getLocale())}
              email={{
                enabled: Boolean(preferences?.emailEnabledAt),
                ready: Boolean(isMailConfigured && contacts.email),
                detail: !isMailConfigured
                  ? t("emailSendingIsntSetUpIn")
                  : contacts.email
                    ? contacts.email
                    : t("yourPrimaryEmailMustBeVerified"),
              }}
              sms={{
                enabled: Boolean(preferences?.smsEnabledAt),
                ready: Boolean(smsConfigured && contacts.phone),
                detail: !smsConfigured
                  ? t("theSmsSenderIsntSetUp")
                  : contacts.phone
                    ? contacts.phone
                    : t("verifyYourAccountsPhoneOrLink"),
              }}
              whatsapp={{
                enabled: Boolean(preferences?.whatsappEnabledAt),
                ready: Boolean(whatsappConfigured && contacts.whatsapp),
                detail: !whatsappConfigured
                  ? t("theWhatsappAlertTemplateIsntSet")
                  : contacts.whatsapp
                    ? t("alertsGoToYourLinkedNumber")
                    : t("linkYourNumberInManageWhatsapp"),
              }}
            />
          }
        />
        {subscription && <SubscriptionSettings {...subscription} />}
      </div>
    </PageContainer>
  );
}
