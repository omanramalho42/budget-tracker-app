import { serve } from 'inngest/next'
import { inngest } from '@/lib/inngest/client'
import { sendDailyNewsSummary, sendSignUpEmail } from '@/lib/inngest/functions'

import { keepReceiptPhoto } from '@/lib/inngest/receipt-photo'
import { registerWhatsAppReceipt } from '@/lib/inngest/whatsapp-receipt'
import { transcribeWhatsAppAudio } from '@/lib/inngest/whatsapp-audio'
import { registerWhatsAppRequest } from '@/lib/inngest/whatsapp-request'
import { meterVoiceCall } from '@/lib/inngest/voice-call'
import { syncSharedPricesJob } from '@/lib/inngest/shared-prices'
import { scanBudgets, deliverBudgetPush } from '@/lib/inngest/budget-notifications'

import { renewMonthlyCredits } from '@/lib/inngest/credit-renewals'
import { notifyDiagnosisLead, sendDiagnosisEmail } from '@/lib/inngest/diagnosis-leads'
import { notifyHabits } from '@/lib/inngest/habits'
import { publishDueInstagramPosts, publishInstagramPost, renewInstagramAccess, syncInstagramPosts } from '@/lib/inngest/instagram-posts'
import { findInstagramComments, replyInstagramComment } from '@/lib/inngest/instagram-replies'
import { sendLeadEmail, sendLeadWhatsApp } from '@/lib/inngest/leads'
import { answerCallRequest, callAboutDay } from '@/lib/inngest/monny-call'
import { callReminders, placeReminderCall } from '@/lib/inngest/reminder-calls'
import { callDebtor, remindDebtors, sendDebtorReminder } from '@/lib/inngest/debtor-reminders'
import { notifyReminders } from '@/lib/inngest/reminders'
import { summarizeDailyExpenses } from '@/lib/inngest/daily-expenses'

// a leitura de documentos pela IA pode levar até 40 s, além do download da foto
// a ligação do Monny: 15 s para abrir, 40 s tocando e, na conversa sobre o dia, os
// 2 minutos de conversa, porque a transcrição só chega a quem está conectado
export const maxDuration = 210

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [sendSignUpEmail, sendDailyNewsSummary, registerWhatsAppReceipt, keepReceiptPhoto, transcribeWhatsAppAudio, registerWhatsAppRequest, scanBudgets, deliverBudgetPush, notifyHabits, syncSharedPricesJob, meterVoiceCall, summarizeDailyExpenses, renewMonthlyCredits, sendLeadEmail, sendLeadWhatsApp, notifyDiagnosisLead, sendDiagnosisEmail, notifyReminders, callReminders, callAboutDay, placeReminderCall, answerCallRequest, remindDebtors, sendDebtorReminder, callDebtor, replyInstagramComment, findInstagramComments, publishDueInstagramPosts, publishInstagramPost, syncInstagramPosts, renewInstagramAccess],
})
