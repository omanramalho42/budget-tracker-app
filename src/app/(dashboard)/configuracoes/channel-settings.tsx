import { getLocale, getTranslations } from 'next-intl/server'
import { alertLanguageOptions } from '@/lib/alert-languages'
import {
  smsSender,
  storedChannelPreferences,
  userAlertLanguage,
  verifiedNotificationContact,
  whatsappSender,
} from '@/lib/budget-delivery'
import { isMailConfigured } from '@/lib/nodemailer'
import { callConfig, canCall } from '@/lib/phone-call'
import { callAccess, callsOpen } from '@/lib/reminder-call'
import { featureCredits } from '@/lib/plan-catalog'
import { prisma } from '@/lib/prisma'
import { getVapidConfig } from '@/lib/push-config'
import { NotificationChannels } from './notification-channels'
import { DayCalls } from './day-calls'
import { ReminderCalls } from './reminder-calls'

/** Canais dos avisos de uma pessoa, em Configurações e no painel de admin. */
export async function ChannelSettings({
  userId,
  clerkUserId,
}: {
  userId: string
  clerkUserId: string
}) {
  const [t, locale, preferences, alertLanguage, contacts] = await Promise.all([
    getTranslations('SettingsPage'),
    getLocale(),
    storedChannelPreferences(userId),
    userAlertLanguage(userId),
    verifiedNotificationContact(clerkUserId).catch(() => ({
      email: undefined,
      phone: undefined,
      whatsapp: undefined,
    })),
  ])
  const smsConfigured = Boolean(smsSender())
  const whatsappConfigured = Boolean(
    await whatsappSender(alertLanguage.language),
  )
  const [access, lastCall] = await Promise.all([
    callAccess(userId, contacts.email),
    prisma.reminderCall.findFirst({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: { createdAt: true, status: true, error: true },
    }),
  ])
  const available = callsOpen(access)
  const phone = canCall(contacts.phone) ? contacts.phone : null
  return (
    <NotificationChannels
      pushKey={getVapidConfig()?.publicKey}
      dailyExpenses={preferences?.dailyExpensesEnabled ?? false}
      newsEmails={Boolean(preferences?.newsEnabledAt)}
      habitAlerts={preferences?.habitAlertsEnabled ?? true}
      language={alertLanguage.chosen}
      appLanguage={alertLanguage.appLanguage}
      languages={alertLanguageOptions(locale)}
      email={{
        enabled: Boolean(preferences?.emailEnabledAt),
        ready: Boolean(isMailConfigured && contacts.email),
        detail: !isMailConfigured
          ? t('emailSendingIsntSetUpIn')
          : contacts.email
            ? contacts.email
            : t('yourPrimaryEmailMustBeVerified'),
      }}
      sms={{
        enabled: Boolean(preferences?.smsEnabledAt),
        ready: Boolean(smsConfigured && contacts.phone),
        detail: !smsConfigured
          ? t('theSmsSenderIsntSetUp')
          : contacts.phone
            ? contacts.phone
            : t('verifyYourAccountsPhoneOrLink'),
      }}
      whatsapp={{
        enabled: Boolean(preferences?.whatsappEnabledAt),
        ready: Boolean(whatsappConfigured && contacts.whatsapp),
        detail: !whatsappConfigured
          ? t('theWhatsappAlertTemplateIsntSet')
          : contacts.whatsapp
            ? t('alertsGoToYourLinkedNumber')
            : t('linkYourNumberInManageWhatsapp'),
      }}
    >
      <ReminderCalls
        enabled={Boolean(preferences?.callEnabledAt)}
        available={available}
        access={access}
        phone={phone}
        caller={callConfig()?.from ?? null}
        credits={featureCredits.reminderCall}
        lastCall={
          lastCall && {
            status: lastCall.status,
            // o motivo técnico só interessa a quem configura
            error: access === 'admin' ? lastCall.error : null,
            providerInviteFailed:
              lastCall.error === 'provider_invite_failed' ||
              lastCall.error === 'openai_provider_invite_failed',
            at: lastCall.createdAt.toISOString(),
          }
        }
      />
      {available && access && phone && (
        <DayCalls
          days={preferences?.nightCallDays ?? []}
          hour={preferences?.nightCallHour ?? 20}
          credits={access === 'admin' ? null : featureCredits.dayCall}
        />
      )}
    </NotificationChannels>
  )
}
