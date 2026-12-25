'use client'

import { useEffect, useState } from 'react'
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import type { AdminInstagram } from '@/lib/instagram-replies'
import {
  DEFAULT_PUBLIC_REPLIES,
  findKeyword,
  MAX_MESSAGE_BYTES,
  MAX_PUBLIC_REPLIES,
  messageBytes,
  parseKeywords,
  personalize,
  USERNAME_TAG,
} from '@/lib/instagram-text'
import { cn } from '@/lib/utils'
import { InstagramReplySchema } from '@/schema/admin'

import { saveInstagramReply, setInstagramReplyEnabled } from '../_actions'
import { getJson, useFormats } from './format'

const STATUSES = ['sending', 'sent', 'failed', 'repeated'] as const

/** Direct automático para quem comenta uma palavra-chave no Instagram. */
export function InstagramCard({ period }: { period: number }) {
  const t = useTranslations('InstagramCard')
  const { formatDateTime, integer } = useFormats()
  const client = useQueryClient()
  const [page, setPage] = useState(1)
  const [confirming, setConfirming] = useState(false)
  useEffect(() => setPage(1), [period])
  const { data, isError, isFetching } = useQuery({
    queryKey: ['admin', 'instagram', period, page],
    queryFn: () =>
      getJson<AdminInstagram>(
        `/api/admin/instagram?period=${period}&page=${page}`,
      ),
    placeholderData: keepPreviousData,
  })
  const toggle = useMutation({
    // a action só aceita o valor: o react-query passa um segundo argumento
    mutationFn: (enabled: boolean) => setInstagramReplyEnabled(enabled),
    onSuccess: (_, enabled) => {
      toast.success(t(enabled ? 'turnedOn' : 'turnedOff'))
      return client.invalidateQueries({ queryKey: ['admin', 'instagram'] })
    },
    onError: () => toast.error(t('failed')),
  })

  const enabled = data?.settings.enabled ?? false
  const situation = !data?.configured ? 'notConnected' : enabled ? 'on' : 'off'
  const status = (value: string) => {
    const known = STATUSES.find((item) => item === value)
    return known ? t(`statuses.${known}`) : value
  }

  return (
    <Card id="instagram" className="scroll-mt-24">
      <CardHeader className="flex-row items-start justify-between gap-4 space-y-0">
        <div className="space-y-1.5">
          <CardTitle>{t('title')}</CardTitle>
          <p className="text-sm text-muted-foreground">{t('description')}</p>
        </div>
        {data && (
          <Switch
            aria-label={t('title')}
            checked={enabled}
            disabled={toggle.isPending || (!enabled && !data.configured)}
            onCheckedChange={(next) =>
              next ? setConfirming(true) : toggle.mutate(false)
            }
          />
        )}
      </CardHeader>
      <CardContent className="space-y-6">
        {isError && (
          <p role="alert" className="text-sm text-destructive">
            {t('error')}
          </p>
        )}
        {!data && !isError && (
          <p className="text-sm text-muted-foreground">{t('loading')}</p>
        )}
        {data && (
          <>
            <p className="rounded-md border bg-muted/50 p-3 text-sm">
              {t(`situation.${situation}`)}
            </p>
            <ReplyForm settings={data.settings} />
            <div className="space-y-3">
              <h3 className="text-sm font-medium">{t('history')}</h3>
              {data.replies.length ? (
                <>
                  <p className="text-sm text-muted-foreground">
                    {t('counts', {
                      sent: integer.format(data.sent),
                      failed: integer.format(data.failed),
                      period,
                    })}
                  </p>
                  <Table aria-busy={isFetching}>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t('when')}</TableHead>
                        <TableHead>{t('person')}</TableHead>
                        <TableHead>{t('keyword')}</TableHead>
                        <TableHead>{t('status')}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.replies.map((reply) => (
                        <TableRow key={reply.commentId}>
                          <TableCell className="whitespace-nowrap tabular-nums">
                            {formatDateTime(reply.createdAt)}
                          </TableCell>
                          <TableCell>@{reply.username}</TableCell>
                          <TableCell>{reply.keyword}</TableCell>
                          <TableCell className="min-w-52">
                            <span
                              className={cn(
                                reply.status === 'failed' &&
                                  'font-medium text-destructive',
                              )}
                            >
                              {status(reply.status)}
                            </span>
                            {reply.publicError && (
                              <p className="text-xs text-muted-foreground">
                                {t('publicFailed', { code: reply.publicError })}
                              </p>
                            )}
                            {reply.error && (
                              <p className="text-xs text-muted-foreground">
                                {reply.error === '190'
                                  ? t('reasons.token')
                                  : reply.error === 'unavailable'
                                    ? t('reasons.unavailable')
                                    : t('reasons.code', { code: reply.error })}
                              </p>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">
                  {t('empty', { period })}
                </p>
              )}
              {(data.pages > 1 || page > 1) && (
                <div className="flex items-center justify-end gap-3 text-sm">
                  <span className="text-muted-foreground">
                    {t('pageOf', { page, pages: data.pages })}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => setPage(page - 1)}
                  >
                    {t('previous')}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page >= data.pages}
                    onClick={() => setPage(page + 1)}
                  >
                    {t('next')}
                  </Button>
                </div>
              )}
            </div>
          </>
        )}
      </CardContent>
      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('confirmTitle')}</AlertDialogTitle>
            <AlertDialogDescription>{t('confirmText')}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('cancel')}</AlertDialogCancel>
            <AlertDialogAction onClick={() => toggle.mutate(true)}>
              {t('confirm')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  )
}

function ReplyForm({ settings }: { settings: AdminInstagram['settings'] }) {
  const t = useTranslations('InstagramCard')
  const client = useQueryClient()
  const [keywords, setKeywords] = useState(settings.keywords.join(', '))
  const [message, setMessage] = useState(settings.message)
  const [replies, setReplies] = useState(settings.publicReplies.join('\n'))
  const [comment, setComment] = useState('')
  const values = {
    keywords: parseKeywords(keywords),
    message: message.trim(),
    publicReplies: replies
      .split('\n')
      .map((reply) => reply.trim())
      .filter(Boolean),
  }
  const valid = InstagramReplySchema.safeParse(values).success
  const changed =
    values.message !== settings.message ||
    values.keywords.join() !== settings.keywords.join() ||
    values.publicReplies.join('\n') !== settings.publicReplies.join('\n')
  const bytes = messageBytes(values.message)
  const match = findKeyword(comment, values.keywords)
  const save = useMutation({
    mutationFn: () => saveInstagramReply(values),
    onSuccess: () => {
      toast.success(t('saved'))
      return client.invalidateQueries({ queryKey: ['admin', 'instagram'] })
    },
    onError: () => toast.error(t('failed')),
  })

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault()
          save.mutate()
        }}
      >
        <div className="space-y-2">
          <Label htmlFor="instagram-keywords">{t('keywords')}</Label>
          <Input
            id="instagram-keywords"
            value={keywords}
            onChange={(event) => setKeywords(event.target.value)}
            aria-describedby="instagram-keywords-hint"
          />
          <p
            id="instagram-keywords-hint"
            className="text-xs text-muted-foreground"
          >
            {t('keywordsHint')}
          </p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="instagram-message">{t('message')}</Label>
          <Textarea
            id="instagram-message"
            rows={11}
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            aria-describedby="instagram-message-hint"
          />
          <p
            id="instagram-message-hint"
            className="flex justify-between gap-4 text-xs text-muted-foreground"
          >
            <span>{t('messageHint', { tag: USERNAME_TAG })}</span>
            <span
              className={cn(
                'shrink-0 tabular-nums',
                bytes > MAX_MESSAGE_BYTES && 'font-medium text-destructive',
              )}
            >
              {bytes}/{MAX_MESSAGE_BYTES}
            </span>
          </p>
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-4">
            <Label htmlFor="instagram-replies">{t('publicReplies')}</Label>
            {!values.publicReplies.length && (
              <Button
                type="button"
                variant="link"
                size="sm"
                className="h-auto p-0"
                onClick={() => setReplies(DEFAULT_PUBLIC_REPLIES.join('\n'))}
              >
                {t('usePublicReplies')}
              </Button>
            )}
          </div>
          <Textarea
            id="instagram-replies"
            rows={8}
            value={replies}
            onChange={(event) => setReplies(event.target.value)}
            aria-describedby="instagram-replies-hint"
          />
          <p
            id="instagram-replies-hint"
            className="text-xs text-muted-foreground"
          >
            {t('publicRepliesHint', {
              tag: USERNAME_TAG,
              max: MAX_PUBLIC_REPLIES,
            })}
          </p>
        </div>
        <Button type="submit" disabled={!valid || !changed || save.isPending}>
          {t('save')}
        </Button>
      </form>
      <div className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="instagram-comment">{t('tryComment')}</Label>
          <Input
            id="instagram-comment"
            value={comment}
            placeholder={t('tryPlaceholder')}
            onChange={(event) => setComment(event.target.value)}
          />
          <p aria-live="polite" className="text-xs text-muted-foreground">
            {!comment.trim()
              ? t('tryHint')
              : match
                ? t('tryMatch', { keyword: match })
                : t('tryNoMatch')}
          </p>
        </div>
        <div className="space-y-2">
          <p className="text-sm font-medium">{t('preview')}</p>
          <p className="max-w-sm whitespace-pre-wrap break-words rounded-2xl rounded-bl-sm bg-muted px-4 py-3 text-sm">
            {personalize(values.message, 'ana.souza')}
          </p>
        </div>
      </div>
    </div>
  )
}
