import { diagnosisEmail } from '@/lib/diagnosis-email'
import { recordLeadNotices } from '@/lib/diagnosis-leads'
import { inngest } from '@/lib/inngest/client'
import { RESEND_AFTER_MS } from '@/lib/lead-gifts'
import { isMailConfigured, mailSender, transporter } from '@/lib/nodemailer'
import { prisma } from '@/lib/prisma'

const saved = { event: 'app/diagnosis.lead.saved' }

/** Avisa o admin. A entrega em cada canal é a mesma dos avisos de orçamento. */
export const notifyDiagnosisLead = inngest.createFunction(
  { id: 'notify-diagnosis-lead', triggers: saved, concurrency: { limit: 1 } },
  async ({ event, step }) => {
    const notices = await step.run('record-notices', () =>
      recordLeadNotices(event.data.leadId),
    )
    if (notices.length)
      await step.sendEvent(
        'deliver-notices',
        notices.map(({ id }) => ({
          id: `budget-notice-${id}`,
          name: 'app/budget.notification.created',
          data: { notificationId: id },
        })),
      )
    return notices.length
  },
)

// A data é gravada em outra etapa: se só ela falhar, o email não sai de novo.
export const sendDiagnosisEmail = inngest.createFunction(
  {
    id: 'send-diagnosis-email',
    triggers: saved,
    concurrency: { limit: 1, key: 'event.data.leadId' },
  },
  async ({ event, step }) => {
    const result = await step.run('send-email', async () => {
      const lead = await prisma.diagnosisLead.findFirst({
        where: { id: event.data.leadId, unsubscribedAt: null },
      })
      const last = lead?.emailSentAt?.getTime() ?? 0
      if (!lead || Date.now() - last < RESEND_AFTER_MS) return 'skipped'
      if (!isMailConfigured) throw new Error('Envio de email não configurado.')
      await transporter.sendMail({
        from: { name: 'Budget Tracker', address: mailSender },
        to: lead.email,
        ...diagnosisEmail(lead),
      })
      return 'sent'
    })
    if (result === 'sent')
      await step.run('save-email-date', async () => {
        await prisma.diagnosisLead.updateMany({
          where: { id: event.data.leadId },
          data: { emailSentAt: new Date() },
        })
      })
    return result
  },
)
