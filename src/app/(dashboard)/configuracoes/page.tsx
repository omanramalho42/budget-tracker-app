import { getTranslations } from 'next-intl/server'
import { redirect } from 'next/navigation'
import { PageContainer, PageHeader } from '@/components/page-layout'
import { getNotificationUserId } from '@/lib/notifications'
import { getVapidConfig } from '@/lib/push-config'
import { prisma } from '@/lib/prisma'
import AccountSettings from './account-settings'
import { NotificationChannels } from './notification-channels'
import {
  smsSender,
  storedChannelPreferences,
  verifiedNotificationContact,
  whatsappSender,
} from '@/lib/budget-delivery'
import { isMailConfigured } from '@/lib/nodemailer'

export default async function SettingsPage() {
  const t = await getTranslations('SettingsPage')
  const id = await getNotificationUserId()
  if (!id) redirect('/sign-in')
  const profile = await prisma.user.findUniqueOrThrow({
    where: { id },
    select: { firstName: true, lastName: true, email: true, clerkUserId: true },
  })
  const [preferences, contacts] = await Promise.all([
    storedChannelPreferences(id),
    verifiedNotificationContact(profile.clerkUserId).catch(() => ({
      email: undefined,
      phone: undefined,
      whatsapp: undefined,
    })),
  ])
  const smsConfigured = Boolean(smsSender())
  const whatsappConfigured = Boolean(whatsappSender())
  return (
    <PageContainer>
      <PageHeader
        title={t('settings')}
        description={t('manageYourProfileLanguageAndThis')}
      />
      <AccountSettings
        profile={{
          firstName: profile.firstName,
          lastName: profile.lastName,
          email: profile.email,
        }}
        publicKey={getVapidConfig()?.publicKey}
      />
      <NotificationChannels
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
      />
    </PageContainer>
  )
}
