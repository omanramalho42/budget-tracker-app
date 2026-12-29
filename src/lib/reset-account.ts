import type { PrismaClient } from '@prisma/client'

/**
 * O que continua depois de zerar a conta: acesso, plano, créditos já usados,
 * canais de aviso e aplicativos conectados. Zerar não pode render outro teste
 * grátis, e quem pediu para não receber lembretes segue sem receber.
 */
export const KEPT_MODELS = [
  'UserUsage',
  'BillingAccount',
  'PlanSubscription',
  'CreditWindow',
  'CreditDebit',
  'AiUsage',
  'ReminderCall',
  'DebtorMessage',
  'ReminderOptOut',
  'BudgetNotificationPreference',
  'WebPushSubscription',
  'OAuthAuthorizationCode',
  'OAuthAccessToken',
  'AccountLinkConfirmation',
]

/**
 * Apaga tudo o que a pessoa registrou, ou nada, se algo falhar. Sem as
 * configurações, o app volta para o /wizard, como no primeiro acesso.
 */
export async function resetAccount(
  db: Omit<PrismaClient, `$${string}`> & Pick<PrismaClient, '$transaction'>,
  userId: string,
) {
  const mine = { where: { userId } }
  await db.$transaction([
    // a transação impede que a categoria dela seja apagada antes
    db.transaction.deleteMany(mine),
    db.reminder.deleteMany(mine),
    db.diagnosis.deleteMany(mine),
    db.purchaseBundle.deleteMany(mine),
    db.assistantConversation.deleteMany(mine),
    db.assistantMemory.deleteMany(mine),
    db.voiceCall.deleteMany(mine),
    db.financialAssistant.deleteMany(mine),
    db.category.deleteMany(mine),
    db.invoiceImport.deleteMany(mine),
    db.bankAccount.deleteMany(mine),
    db.wishItem.deleteMany(mine),
    db.goalMember.deleteMany(mine),
    db.savingsGoal.deleteMany(mine),
    db.whatsAppDraft.deleteMany(mine),
    db.callEntry.deleteMany(mine),
    db.companySearch.deleteMany(mine),
    db.budgetNotification.deleteMany(mine),
    db.achievement.deleteMany(mine),
    db.activityDay.deleteMany(mine),
    db.monthHistory.deleteMany(mine),
    db.yearHistory.deleteMany(mine),
    db.userSettings.deleteMany(mine),
  ])
}
