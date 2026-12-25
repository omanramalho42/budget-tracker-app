import { getLocale, getTranslations } from "next-intl/server";
import { alertLanguageOptions } from "@/lib/alert-languages";
import {
  smsSender,
  storedChannelPreferences,
  userAlertLanguage,
  verifiedNotificationContact,
  whatsappSender,
} from "@/lib/budget-delivery";
import { isMailConfigured } from "@/lib/nodemailer";
import { NotificationChannels } from "./notification-channels";

/** Canais dos avisos de uma pessoa, em Configurações e no painel de admin. */
export async function ChannelSettings({
  userId,
  clerkUserId,
}: {
  userId: string;
  clerkUserId: string;
}) {
  const [t, locale, preferences, alertLanguage, contacts] = await Promise.all([
    getTranslations("SettingsPage"),
    getLocale(),
    storedChannelPreferences(userId),
    userAlertLanguage(userId),
    verifiedNotificationContact(clerkUserId).catch(() => ({
      email: undefined,
      phone: undefined,
      whatsapp: undefined,
    })),
  ]);
  const smsConfigured = Boolean(smsSender());
  const whatsappConfigured = Boolean(
    await whatsappSender(alertLanguage.language),
  );
  return (
    <NotificationChannels
      dailyExpenses={preferences?.dailyExpensesEnabled ?? false}
      habitAlerts={preferences?.habitAlertsEnabled ?? true}
      language={alertLanguage.chosen}
      appLanguage={alertLanguage.appLanguage}
      languages={alertLanguageOptions(locale)}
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
  );
}
