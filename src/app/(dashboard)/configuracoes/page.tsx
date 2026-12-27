import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { malvoConfig } from "@/lib/malvo";
import { redirect } from "next/navigation";
import { PageContainer, PageHeader } from "@/components/page-layout";
import { getNotificationUserId } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import AccountSettings from "./account-settings";
import { AppearanceSettings } from "@/components/appearance-settings";
import { RiskArea } from "./risk-area";
import { SubscriptionSettings } from "./subscription-settings";
import { plans, refundDeadline } from "@/lib/plan-catalog";
import { usedRefund } from "@/lib/stripe-billing";
import { ChannelSettings } from "./channel-settings";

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
  const billing = await prisma.billingAccount.findUnique({
    where: { userId: id },
  });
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
          {malvoConfig() && (
            <Link className="rounded-xl bg-background px-4 py-2" href="/open-finance">
              Open Finance
            </Link>
          )}
          <Link className="rounded-xl bg-background px-4 py-2" href="/planos">
            {t("plansAndCredits")}
          </Link>
          <Link
            className="rounded-xl bg-background px-4 py-2"
            href="/primeiros-passos"
          >
            {t("firstSteps")}
          </Link>
          <a
            className="rounded-xl bg-red-500/10 px-4 py-2 text-red-700 dark:text-red-400"
            href="#risco"
          >
            {t("riskArea")}
          </a>
        </nav>
        <AccountSettings
          profile={{
            firstName: profile.firstName,
            lastName: profile.lastName,
          }}
          channels={
            <ChannelSettings userId={id} clerkUserId={profile.clerkUserId} />
          }
        />
        {subscription && <SubscriptionSettings {...subscription} />}
        <RiskArea />
      </div>
    </PageContainer>
  );
}
