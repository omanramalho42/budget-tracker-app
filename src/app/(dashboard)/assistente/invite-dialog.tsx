'use client'

import { useTranslations } from 'next-intl'
import { useQuery } from '@tanstack/react-query'
import { Copy, Loader2, Mail, MessageCircle } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { formatHour, whatsappLink } from '@/lib/reminders'

import { GetInviteLink, type ReminderItem } from '../_actions/reminders'

/** Convite para a outra pessoa aceitar lembretes por email. */
export function InviteDialog({
  reminder,
  amount,
  date,
  onClose,
}: {
  reminder: ReminderItem
  amount: string
  date: string
  onClose: () => void
}) {
  const t = useTranslations('Reminders.invite')
  const tNames = useTranslations('Reminders.channelNames')
  const closed =
    reminder.invite === 'accepted' || reminder.invite === 'declined'
      ? reminder.invite
      : null
  // o canal que a pessoa escolheu foi desligado depois do aceite
  const channelOff =
    closed === 'accepted' &&
    reminder.inviteChannel !== null &&
    !reminder.channels.includes(reminder.inviteChannel)
  const {
    data: link,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['reminder-invite', reminder.id],
    queryFn: () => GetInviteLink(reminder.id),
    enabled: !closed,
    staleTime: Infinity,
  })
  const message = t('message', {
    name: reminder.title,
    amount,
    date,
    link: link ?? '',
  })
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link!)
      toast.success(t('copied'))
    } catch {
      toast.error(t('couldntCopy'))
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] w-[95vw] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="break-words">
            {t('title', { name: reminder.title })}
          </DialogTitle>
          <DialogDescription>
            {t(
              channelOff
                ? 'channelOffText'
                : closed === 'accepted' && reminder.inviteChannel === 'call'
                  ? 'acceptedCallText'
                : closed
                  ? `${closed}Text`
                  : 'text',
              {
                time: formatHour(reminder.hour),
                channel: reminder.inviteChannel
                  ? tNames(reminder.inviteChannel)
                  : '',
              },
            )}
          </DialogDescription>
        </DialogHeader>
        {!closed &&
          (isError ? (
            <div className="space-y-2">
              <p role="alert" className="text-sm">
                {t('failed')}
              </p>
              <Button variant="outline" onClick={() => refetch()}>
                {t('tryAgain')}
              </Button>
            </div>
          ) : !link ? (
            <Loader2
              aria-label={t('loading')}
              className="mx-auto h-6 w-6 animate-spin"
            />
          ) : (
            <>
              {reminder.invite === 'pending' && (
                <p className="text-sm font-medium">{t('pendingText')}</p>
              )}
              <Input readOnly value={link} aria-label={t('link')} />
              <DialogFooter className="flex-wrap gap-2 sm:space-x-0">
                <Button variant="secondary" onClick={copy}>
                  <Copy className="mr-2 h-4 w-4" /> {t('copy')}
                </Button>
                <Button variant="secondary" asChild>
                  <a
                    href={`mailto:?subject=${encodeURIComponent(t('emailSubject'))}&body=${encodeURIComponent(message)}`}
                  >
                    <Mail className="mr-2 h-4 w-4" /> {t('sendEmail')}
                  </a>
                </Button>
                <Button asChild>
                  <a
                    href={whatsappLink(reminder.phone, message)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <MessageCircle className="mr-2 h-4 w-4" /> {t('send')}
                  </a>
                </Button>
              </DialogFooter>
            </>
          ))}
      </DialogContent>
    </Dialog>
  )
}
