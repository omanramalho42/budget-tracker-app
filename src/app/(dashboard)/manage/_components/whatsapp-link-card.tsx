'use client'

import { usePlanGate } from '@/components/plans/plans-dialog'
import { usePlanErrorToast } from '@/lib/use-plan-error'
import { useLocale, useTranslations } from 'next-intl'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { MessageCircle } from 'lucide-react'
import Link from 'next/link'
import { toast } from 'sonner'

import {
  GetWhatsAppLink,
  StartWhatsAppLink,
  UnlinkWhatsApp,
  WhatsAppLinkState,
} from '../../_actions/whatsapp'

import SkeletonWrapper from '@/components/skeleton-wrapper'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'

function formatPhone(digits: string) {
  return `+${digits}`
}

export default function WhatsAppLinkCard() {
  const t = useTranslations('WhatsAppLinkCard')
  const showError = usePlanErrorToast()
  const allowed = usePlanGate()
  const locale = useLocale()
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: ['whatsapp-link'],
    queryFn: () => GetWhatsAppLink(),
  })

  const onSuccess = (data: WhatsAppLinkState) =>
    queryClient.setQueryData(['whatsapp-link'], data)

  const start = useMutation({
    mutationFn: () => StartWhatsAppLink(),
    onSuccess,
    onError: (error) => showError(error, t('couldntGenerateTheCode')),
  })
  const unlink = useMutation({
    mutationFn: () => UnlinkWhatsApp(),
    onSuccess: (data) => {
      onSuccess(data)
      toast.success(t('whatsappUnlinked'))
    },
    onError: () => toast.error(t('somethingWentWrong')),
  })

  const data = query.data

  return (
    <SkeletonWrapper isLoading={query.isLoading} fullWidth={false}>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MessageCircle className="h-12 w-12 shrink-0 rounded-lg bg-emerald-400/10 p-2 text-emerald-500" />
            <div>
              WhatsApp
              <div className="text-sm font-normal text-muted-foreground">
                {t('askByTextOrAudioIn')}
              </div>
            </div>
          </CardTitle>
          <CardDescription />
        </CardHeader>
        <CardContent className="flex flex-col gap-3 text-sm">
          {data && !data.enabled && (
            <p className="text-muted-foreground">
              {t('theWhatsappIntegrationIsntSetUp')}
            </p>
          )}

          {data?.enabled && data.fixedNumbers.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary">{t('linkedByTheAdministrator')}</Badge>
              <span>{data.fixedNumbers.map(formatPhone).join(', ')}</span>
              <span className="text-muted-foreground">
                {t('toRemoveItAskTheServer')}
              </span>
            </div>
          )}

          {/* um número também fixado pelo servidor aparece só no bloco do
              administrador: desvincular no app não o revogaria */}
          {data?.enabled &&
            data.linkedNumber &&
            !data.fixedNumbers.includes(data.linkedNumber) && (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="secondary">{t('linked')}</Badge>
                  <span>{formatPhone(data.linkedNumber)}</span>
                  <span className="text-muted-foreground">
                    {t('sendTo', { botNumber: formatPhone(data.botNumber!) })}
                  </span>
                </div>
                <Button
                  variant="outline"
                  disabled={unlink.isPending}
                  onClick={() => unlink.mutate()}
                >
                  {t('unlink')}
                </Button>
              </div>
            )}

          {data?.enabled &&
            !data.linkedNumber &&
            data.fixedNumbers.length === 0 &&
            !data.code && (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-muted-foreground">
                  {t('linkYourNumberToSendAudio')}
                </p>
                <Button
                  disabled={start.isPending}
                  onClick={async () => {
                    if (await allowed()) start.mutate()
                  }}
                >
                  {t('linkNumber')}
                </Button>
              </div>
            )}

          {data?.enabled && !data.linkedNumber && data.code && (
            <div className="flex flex-col gap-3">
              <p>
                {t('fromYourWhatsappSendTheMessage')}{' '}
                <strong>{formatPhone(data.botNumber!)}</strong>{t('theCodeIsValidUntil')}{' '}
                {new Date(data.codeExpiresAt!).toLocaleTimeString(locale, {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
                .
              </p>
              <code className="w-fit rounded-md bg-muted px-3 py-2 text-base font-semibold tracking-widest">
                VINCULAR {data.code}
              </code>
              <div className="flex flex-wrap gap-2">
                <Button asChild>
                  <a
                    href={`https://wa.me/${data.botNumber}?text=${encodeURIComponent(`VINCULAR ${data.code}`)}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {t('openInWhatsapp')}
                  </a>
                </Button>
                <Button
                  variant="outline"
                  disabled={query.isFetching}
                  onClick={() => query.refetch()}
                >
                  {t('iveSentIt')}
                </Button>
              </div>
            </div>
          )}

          {/* o Twilio descarta o arquivo acima de 16 MB sem avisar o app */}
          {data?.enabled && (
            <p className="text-muted-foreground">
              {t('pdfLimit')}{' '}
              <Link
                href="/?importar=fatura"
                className="font-medium text-foreground underline underline-offset-4"
              >
                {t('importInApp')}
              </Link>
            </p>
          )}
        </CardContent>
      </Card>
    </SkeletonWrapper>
  )
}
