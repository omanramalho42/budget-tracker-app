import { serve } from 'inngest/next'
import { inngest } from '@/lib/inngest/client'
import { sendDailyNewsSummary, sendSignUpEmail } from '@/lib/inngest/functions'

import { registerWhatsAppReceipt } from '@/lib/inngest/whatsapp-receipt'
import { transcribeWhatsAppAudio } from '@/lib/inngest/whatsapp-audio'
import { registerWhatsAppRequest } from '@/lib/inngest/whatsapp-request'
import { meterVoiceCall } from '@/lib/inngest/voice-call'
import { syncSharedPricesJob } from '@/lib/inngest/shared-prices'
import { scanBudgets, deliverBudgetPush } from '@/lib/inngest/budget-notifications'

import { renewMonthlyCredits } from '@/lib/inngest/credit-renewals'
import { notifyDiagnosisLead, sendDiagnosisEmail } from '@/lib/inngest/diagnosis-leads'
import { notifyHabits } from '@/lib/inngest/habits'
import { replyInstagramComment } from '@/lib/inngest/instagram-replies'
import { sendLeadEmail, sendLeadWhatsApp } from '@/lib/inngest/leads'
import { answerCallRequest } from '@/lib/inngest/monny-call'
import { callAtNight, callReminders, placeReminderCall } from '@/lib/inngest/reminder-calls'
import { callDebtor, remindDebtors, sendDebtorReminder } from '@/lib/inngest/debtor-reminders'
import { notifyReminders } from '@/lib/inngest/reminders'
import { summarizeDailyExpenses } from '@/lib/inngest/daily-expenses'

// a leitura de documentos pela IA pode levar até 40 s, além do download da foto
// a ligação do Monny: 15 s para abrir, 40 s tocando e, em "Monny, me liga", os
// 2 minutos de conversa, porque a transcrição só chega a quem está conectado
export const maxDuration = 210

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [sendSignUpEmail, sendDailyNewsSummary, registerWhatsAppReceipt, transcribeWhatsAppAudio, registerWhatsAppRequest, scanBudgets, deliverBudgetPush, notifyHabits, syncSharedPricesJob, meterVoiceCall, summarizeDailyExpenses, renewMonthlyCredits, sendLeadEmail, sendLeadWhatsApp, notifyDiagnosisLead, sendDiagnosisEmail, notifyReminders, callReminders, callAtNight, placeReminderCall, answerCallRequest, remindDebtors, sendDebtorReminder, callDebtor, replyInstagramComment],
})
