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
        title="Configurações"
        description="Gerencie seu perfil e os avisos deste dispositivo."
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
            ? 'O envio de e-mail ainda não foi configurado neste ambiente.'
            : contacts.email
              ? contacts.email
              : 'Seu e-mail principal precisa estar verificado.',
        }}
        sms={{
          enabled: Boolean(preferences?.smsEnabledAt),
          ready: Boolean(smsConfigured && contacts.phone),
          detail: !smsConfigured
            ? 'O remetente de SMS ainda não foi configurado neste ambiente.'
            : contacts.phone
              ? contacts.phone
              : 'Verifique o telefone da conta ou vincule seu número em Gerenciar → WhatsApp.',
        }}
        whatsapp={{
          enabled: Boolean(preferences?.whatsappEnabledAt),
          ready: Boolean(whatsappConfigured && contacts.whatsapp),
          detail: !whatsappConfigured
            ? 'O template de alertas do WhatsApp ainda não foi configurado.'
            : contacts.whatsapp
              ? 'Os avisos vão para o seu número vinculado.'
              : 'Vincule seu número em Gerenciar → WhatsApp.',
        }}
      />
    </PageContainer>
  )
}
