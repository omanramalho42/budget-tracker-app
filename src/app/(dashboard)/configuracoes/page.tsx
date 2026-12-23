import Link from 'next/link';
import { redirect } from "next/navigation";
import { PageContainer, PageHeader } from "@/components/page-layout";
import { getNotificationUserId } from "@/lib/notifications";
import { getVapidConfig } from "@/lib/push-config";
import { prisma } from "@/lib/prisma";
import AccountSettings from "./account-settings";
import { NotificationChannels } from "./notification-channels";
import {
  smsSender,
  storedChannelPreferences,
  verifiedNotificationContact,
  whatsappSender,
} from "@/lib/budget-delivery";
import { isMailConfigured } from "@/lib/nodemailer";

export default async function SettingsPage() {
  const id = await getNotificationUserId();
  if (!id) redirect("/sign-in");
  const profile = await prisma.user.findUniqueOrThrow({
    where: { id },
    select: { firstName: true, lastName: true, clerkUserId: true },
  });
  const [preferences, contacts] = await Promise.all([
    storedChannelPreferences(id),
    verifiedNotificationContact(profile.clerkUserId).catch(() => ({
      email: undefined,
      phone: undefined,
      whatsapp: undefined,
    })),
  ]);
  const smsConfigured = Boolean(smsSender());
  const whatsappConfigured = Boolean(whatsappSender());
  return (
    <PageContainer>
      <div className="rounded-3xl border border-violet-500/20 bg-gradient-to-br from-violet-50 via-background to-blue-50 p-4 [--primary-foreground:0_0%_100%] [--primary:258_73%_49%] [--ring:256_80%_65%] dark:from-[#17122c] dark:to-[#101c31] sm:p-6 [&_.bg-card]:border-violet-500/25 dark:[&_.bg-card]:bg-[#16152b] [&_input[type=checkbox]]:accent-violet-600">
        <PageHeader
          title="Configurações"
          description="Gerencie seu perfil e os avisos deste dispositivo."
        />
        <nav
          aria-label="Atalhos de configurações"
          className="mb-6 flex flex-wrap gap-2 text-sm font-semibold"
        >
          <a
            className="rounded-xl bg-violet-500/15 px-4 py-2 text-violet-800 dark:text-violet-200"
            href="#conta"
          >
            Conta
          </a>
          <a
            className="rounded-xl bg-blue-500/10 px-4 py-2 text-blue-800 dark:text-sky-200"
            href="#notificacoes"
          >
            Notificações
          </a>
          <Link className="rounded-xl bg-background px-4 py-2" href="/planos">
            Planos e créditos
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
              email={{
                enabled: Boolean(preferences?.emailEnabledAt),
                ready: Boolean(isMailConfigured && contacts.email),
                detail: !isMailConfigured
                  ? "O envio de e-mail ainda não foi configurado neste ambiente."
                  : contacts.email
                    ? contacts.email
                    : "Seu e-mail principal precisa estar verificado.",
              }}
              sms={{
                enabled: Boolean(preferences?.smsEnabledAt),
                ready: Boolean(smsConfigured && contacts.phone),
                detail: !smsConfigured
                  ? "O remetente de SMS ainda não foi configurado neste ambiente."
                  : contacts.phone
                    ? contacts.phone
                    : "Verifique o telefone da conta ou vincule seu número em Gerenciar → WhatsApp.",
              }}
              whatsapp={{
                enabled: Boolean(preferences?.whatsappEnabledAt),
                ready: Boolean(whatsappConfigured && contacts.whatsapp),
                detail: !whatsappConfigured
                  ? "O template de alertas do WhatsApp ainda não foi configurado."
                  : contacts.whatsapp
                    ? "Os avisos vão para o seu número vinculado."
                    : "Vincule seu número em Gerenciar → WhatsApp.",
              }}
            />
          }
        />
      </div>
    </PageContainer>
  );
}
