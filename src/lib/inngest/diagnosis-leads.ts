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

// A data é gravada antes do envio e só por um pedido de cada vez: dois pedidos
// seguidos não mandam dois emails. No máximo um por dia para cada endereço,
// mesmo com respostas novas, porque o quiz é público.
export const sendDiagnosisEmail = inngest.createFunction(
  {
    id: 'send-diagnosis-email',
    triggers: saved,
    concurrency: { limit: 1, key: 'event.data.leadId' },
  },
  ({ event, step }) =>
    step.run('send-email', async () => {
      if (!isMailConfigured) throw new Error('Envio de email não configurado.')
      const lead = await prisma.diagnosisLead.findFirst({
        where: { id: event.data.leadId, unsubscribedAt: null },
      })
      if (!lead) return 'skipped'
      const { id, emailSentAt } = lead
      if (emailSentAt && Date.now() - emailSentAt.getTime() < RESEND_AFTER_MS)
        return 'skipped'
      const sentAt = new Date()
      const claimed = await prisma.diagnosisLead.updateMany({
        where: { id, emailSentAt, unsubscribedAt: null },
        data: { emailSentAt: sentAt },
      })
      if (!claimed.count) return 'skipped'
      try {
        await transporter.sendMail({
          from: { name: 'Budget Tracker', address: mailSender },
          to: lead.email,
          ...diagnosisEmail(lead),
        })
      } catch (error) {
        // devolve a data para a próxima tentativa poder enviar
        await prisma.diagnosisLead.updateMany({
          where: { id, emailSentAt: sentAt },
          data: { emailSentAt },
        })
        throw error
      }
      return 'sent'
    }),
)
