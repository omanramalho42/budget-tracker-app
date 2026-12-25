'use client'

import { useMemo, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowDown, ExternalLink } from 'lucide-react'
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
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import type { AdminPosts } from '@/lib/instagram-posts'
import { askedKeyword, MAX_CAPTION } from '@/lib/instagram-text'
import { cn } from '@/lib/utils'
import {
  CaptionFileSchema,
  InstagramPostSchema,
  MAX_NEW_POSTS,
} from '@/schema/admin'

import {
  addInstagramPosts,
  deleteInstagramPost,
  saveInstagramPost,
  signVideoUpload,
  syncInstagram,
} from '../_actions'
import { getJson, useFormats } from './format'

const POSTS_KEY = ['admin', 'instagram-posts']
const INTERVALS = [12, 24, 48] as const
const STATUSES = ['draft', 'scheduled', 'publishing', 'failed'] as const
const REASONS = ['190', 'late', 'video', 'slow', 'unavailable'] as const
const NUMBERS = [
  'views',
  'reach',
  'likes',
  'comments',
  'saved',
  'shares',
  'directs',
] as const
type NumberKey = (typeof NUMBERS)[number]

/** Data no formato do campo datetime-local, no fuso de quem está vendo. */
function toLocalInput(iso: string | null) {
  if (!iso) return ''
  const date = new Date(iso)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16)
}

async function uploadVideo(file: File) {
  const { url, fields } = await signVideoUpload()
  const form = new FormData()
  for (const [name, value] of Object.entries(fields)) form.append(name, value)
  form.append('file', file)
  const response = await fetch(url, { method: 'POST', body: form })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  const { secure_url } = (await response.json()) as { secure_url: string }
  return secure_url
}

/** Fila de Reels do perfil e o resultado dos posts publicados. */
export function ReelsCard({ period }: { period: number }) {
  const t = useTranslations('ReelsCard')
  const { data, isError } = useQuery({
    queryKey: POSTS_KEY,
    queryFn: () => getJson<AdminPosts>('/api/admin/instagram/posts'),
    // a publicação começa e termina sozinha, sem ninguém clicar
    refetchInterval: ({ state }) => {
      const has = (wanted: string) =>
        state.data?.queue.some(({ status }) => status === wanted)
      return has('publishing') ? 15_000 : has('scheduled') ? 60_000 : false
    },
  })

  return (
    <Card id="reels" className="scroll-mt-24">
      <CardHeader>
        <CardTitle>{t('title')}</CardTitle>
        <p className="text-sm text-muted-foreground">{t('description')}</p>
      </CardHeader>
      <CardContent className="space-y-8">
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
            {!data.configured && (
              <p className="rounded-md border bg-muted/50 p-3 text-sm">
                {t('notConnected')}
              </p>
            )}
            <AddVideos />
            <section className="space-y-3">
              <h3 className="text-sm font-medium">{t('queue')}</h3>
              {data.queue.length ? (
                <ul className="space-y-4">
                  {data.queue.map((post) => (
                    // outra situação ou data no servidor recomeça o formulário
                    <QueuedPost
                      key={`${post.id}-${post.status}-${post.scheduledAt}`}
                      post={post}
                    />
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">
                  {t('queueEmpty')}
                </p>
              )}
            </section>
            <Published data={data} period={period} />
          </>
        )}
      </CardContent>
    </Card>
  )
}

function AddVideos() {
  const t = useTranslations('ReelsCard')
  const client = useQueryClient()
  const [files, setFiles] = useState<File[]>([])
  const [keyword, setKeyword] = useState('GUIA')
  const [first, setFirst] = useState('')
  const [hours, setHours] = useState('24')
  const [done, setDone] = useState(0)
  // recria o campo de arquivos, que o React não consegue esvaziar
  const [round, setRound] = useState(0)
  // se um envio falhar, tentar de novo não repete os que já entraram na fila
  const queued = useRef(new Set<File>())
  // pelo nome, para os vídeos numerados saírem em ordem
  const videos = files
    .filter((file) => file.type.startsWith('video/'))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
  const ready =
    videos.length > 0 && videos.length <= MAX_NEW_POSTS && keyword.trim() !== ''

  const send = useMutation({
    mutationFn: async () => {
      const captions = new Map<string, string>()
      for (const file of files.filter(({ name }) => name.endsWith('.json'))) {
        const parsed = CaptionFileSchema.safeParse(
          await file
            .text()
            .then(JSON.parse)
            .catch(() => null),
        )
        if (!parsed.success) throw new Error(t('badCaptions'))
        for (const { file: name, caption } of parsed.data)
          captions.set(name, caption)
      }
      const start = first ? new Date(first).getTime() : null
      setDone(0)
      for (const [index, video] of videos.entries()) {
        if (!queued.current.has(video)) {
          // um por vez: se um falhar, os anteriores já estão na fila
          await addInstagramPosts([
            {
              videoUrl: await uploadVideo(video),
              caption:
                captions.get(video.name) ??
                t('defaultCaption', { keyword: keyword.trim().toUpperCase() }),
              scheduledAt:
                start === null
                  ? null
                  : new Date(start + index * Number(hours) * 3_600_000),
            },
          ])
          queued.current.add(video)
        }
        setDone(index + 1)
      }
      return videos.length
    },
    onSuccess: (count) => {
      toast.success(t('added', { count }))
      setFiles([])
      setRound(round + 1)
    },
    onError: (error) =>
      toast.error(
        error.message === t('badCaptions') ? error.message : t('failed'),
      ),
    onSettled: () => client.invalidateQueries({ queryKey: POSTS_KEY }),
  })

  return (
    <form
      className="space-y-4 rounded-lg border p-4"
      onSubmit={(event) => {
        event.preventDefault()
        send.mutate()
      }}
    >
      <h3 className="text-sm font-medium">{t('add')}</h3>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="space-y-2">
          <Label htmlFor="reels-files">{t('files')}</Label>
          <Input
            key={round}
            id="reels-files"
            type="file"
            multiple
            accept="video/mp4,video/quicktime,.json"
            disabled={send.isPending}
            onChange={(event) => setFiles(Array.from(event.target.files ?? []))}
            aria-describedby="reels-files-hint"
          />
          <p id="reels-files-hint" className="text-xs text-muted-foreground">
            {t('filesHint', { max: MAX_NEW_POSTS })}
          </p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="reels-keyword">{t('keyword')}</Label>
          <Input
            id="reels-keyword"
            value={keyword}
            maxLength={40}
            onChange={(event) => setKeyword(event.target.value)}
            aria-describedby="reels-keyword-hint"
          />
          <p id="reels-keyword-hint" className="text-xs text-muted-foreground">
            {t('keywordHint')}
          </p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="reels-first">{t('first')}</Label>
          <Input
            id="reels-first"
            type="datetime-local"
            value={first}
            onChange={(event) => setFirst(event.target.value)}
            aria-describedby="reels-first-hint"
          />
          <p id="reels-first-hint" className="text-xs text-muted-foreground">
            {t('firstHint')}
          </p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="reels-every">{t('every')}</Label>
          <Select value={hours} onValueChange={setHours} disabled={!first}>
            <SelectTrigger id="reels-every">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {INTERVALS.map((value) => (
                <SelectItem key={value} value={String(value)}>
                  {t('hours', { hours: value })}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <Button type="submit" disabled={!ready || send.isPending}>
        {send.isPending
          ? t('sending', { done, total: videos.length })
          : t('send', { count: videos.length })}
      </Button>
    </form>
  )
}

function QueuedPost({ post }: { post: AdminPosts['queue'][number] }) {
  const t = useTranslations('ReelsCard')
  const client = useQueryClient()
  const [caption, setCaption] = useState(post.caption)
  const [when, setWhen] = useState(toLocalInput(post.scheduledAt))
  const refresh = () => client.invalidateQueries({ queryKey: POSTS_KEY })
  // sem mexer na data, vale a original: o campo não mostra o fuso
  const chosenDate = () =>
    new Date(
      post.scheduledAt && when === toLocalInput(post.scheduledAt)
        ? post.scheduledAt
        : when,
    )
  const save = useMutation({
    mutationFn: (scheduledAt: Date | null) =>
      saveInstagramPost({ id: post.id, caption, scheduledAt }),
    onSuccess: () => toast.success(t('saved')),
    onError: () => toast.error(t('failed')),
    onSettled: refresh,
  })
  const remove = useMutation({
    mutationFn: () => deleteInstagramPost(post.id),
    onSuccess: () => toast.success(t('deleted')),
    onError: () => toast.error(t('failed')),
    onSettled: refresh,
  })
  const locked = post.status === 'publishing'
  const busy = locked || save.isPending || remove.isPending
  const valid = InstagramPostSchema.shape.caption.safeParse(caption).success
  const status = STATUSES.find((item) => item === post.status)
  const reason = REASONS.find((item) => item === post.error)

  return (
    <li className="flex flex-col gap-4 rounded-lg border p-4 sm:flex-row">
      <video
        src={post.videoUrl ?? undefined}
        controls
        playsInline
        preload="metadata"
        aria-label={post.caption}
        className="aspect-[9/16] w-36 shrink-0 self-center rounded-md bg-black sm:self-start"
      />
      <div className="min-w-0 flex-1 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge
            variant={post.status === 'failed' ? 'destructive' : 'secondary'}
          >
            {status ? t(`statuses.${status}`) : post.status}
          </Badge>
          {post.error && (
            <p className="text-xs text-muted-foreground">
              {reason
                ? t(`reasons.${reason}`)
                : t('reasons.code', { code: post.error })}
            </p>
          )}
        </div>
        <div className="space-y-2">
          <Label htmlFor={`caption-${post.id}`}>{t('caption')}</Label>
          <Textarea
            id={`caption-${post.id}`}
            rows={6}
            value={caption}
            disabled={locked}
            onChange={(event) => setCaption(event.target.value)}
          />
          <p className="flex justify-between gap-4 text-xs text-muted-foreground">
            <span>{!askedKeyword(caption) && t('noKeyword')}</span>
            <span
              className={cn(
                'shrink-0 tabular-nums',
                caption.trim().length > MAX_CAPTION &&
                  'font-medium text-destructive',
              )}
            >
              {caption.trim().length}/{MAX_CAPTION}
            </span>
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <div className="space-y-2">
            <Label htmlFor={`when-${post.id}`}>{t('when')}</Label>
            <Input
              id={`when-${post.id}`}
              type="datetime-local"
              value={when}
              disabled={locked}
              onChange={(event) => setWhen(event.target.value)}
              className="w-auto"
            />
          </div>
          <Button
            disabled={busy || !valid || !when}
            onClick={() => save.mutate(chosenDate())}
          >
            {t('schedule')}
          </Button>
          <Button
            variant="outline"
            disabled={busy || !valid}
            onClick={() => save.mutate(null)}
          >
            {t('saveDraft')}
          </Button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="ghost" disabled={busy}>
                {t('delete')}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{t('deleteTitle')}</AlertDialogTitle>
                <AlertDialogDescription>
                  {t('deleteText')}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{t('cancel')}</AlertDialogCancel>
                <AlertDialogAction onClick={() => remove.mutate()}>
                  {t('delete')}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>
    </li>
  )
}

function Published({ data, period }: { data: AdminPosts; period: number }) {
  const t = useTranslations('ReelsCard')
  const { formatDate, formatDateTime, integer } = useFormats()
  const client = useQueryClient()
  // sem coluna escolhida, os mais novos primeiro
  const [sort, setSort] = useState<NumberKey | null>(null)
  const refresh = useMutation({
    mutationFn: () => syncInstagram(),
    onSuccess: () => {
      toast.success(t('refreshed'))
      return client.invalidateQueries({ queryKey: POSTS_KEY })
    },
    onError: () => toast.error(t('failed')),
  })
  const posts = useMemo(() => {
    const since = Date.now() - period * 86_400_000
    const recent = data.published.filter(
      ({ publishedAt }) => publishedAt && Date.parse(publishedAt) >= since,
    )
    return sort
      ? recent.sort((a, b) => (b[sort] ?? -1) - (a[sort] ?? -1))
      : recent
  }, [data.published, period, sort])
  const label = (key: NumberKey) => t(key === 'saved' ? 'saves' : key)

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-medium">{t('published')}</h3>
        <div className="flex items-center gap-3">
          {data.syncedAt && (
            <span className="text-xs text-muted-foreground">
              {t('syncedAt', { date: formatDateTime(data.syncedAt) })}
            </span>
          )}
          <Button
            variant="outline"
            size="sm"
            disabled={!data.configured || refresh.isPending}
            onClick={() => refresh.mutate()}
          >
            {t('refresh')}
          </Button>
        </div>
      </div>
      {posts.length ? (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('post')}</TableHead>
              {NUMBERS.map((key) => (
                <TableHead
                  key={key}
                  aria-sort={sort === key ? 'descending' : undefined}
                  className="text-right"
                >
                  <button
                    type="button"
                    onClick={() => setSort(sort === key ? null : key)}
                    className="inline-flex items-center gap-1 hover:text-foreground"
                  >
                    {label(key)}
                    {sort === key && (
                      <ArrowDown className="size-3" aria-hidden />
                    )}
                  </button>
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {posts.map((post) => (
              <TableRow key={post.id}>
                <TableCell>
                  <div className="flex min-w-64 items-center gap-3">
                    {post.thumbnailUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={post.thumbnailUrl}
                        alt=""
                        loading="lazy"
                        className="aspect-[9/16] w-10 shrink-0 rounded object-cover"
                      />
                    ) : (
                      <span className="aspect-[9/16] w-10 shrink-0 rounded bg-muted" />
                    )}
                    <div className="min-w-0 space-y-1">
                      <p className="line-clamp-2">
                        {post.caption || t('noCaption')}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        {formatDate(post.publishedAt)}
                        {post.keyword && (
                          <Badge variant="outline">{post.keyword}</Badge>
                        )}
                        {post.permalink && (
                          <a
                            href={post.permalink}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={t('open')}
                            className="hover:text-foreground"
                          >
                            <ExternalLink className="size-3.5" aria-hidden />
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                </TableCell>
                {NUMBERS.map((key) => (
                  <TableCell key={key} className="text-right tabular-nums">
                    {post[key] === null ? '—' : integer.format(post[key])}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : (
        <p className="text-sm text-muted-foreground">
          {t('publishedEmpty', { period })}
        </p>
      )}
      <p className="text-xs text-muted-foreground">{t('directsHint')}</p>
    </section>
  )
}
