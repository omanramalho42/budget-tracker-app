'use client'

import { useState } from 'react'
import { MessageCircle, Mic, Trash2 } from 'lucide-react'
import { useFormatter, useNow, useTranslations } from 'next-intl'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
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
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

import {
  DeleteConversation,
  ListConversations,
  type ConversationSummary,
} from '../../_actions/assistant-chat'

export const historyKey = ['monny', 'conversations'] as const

const FILTERS = ['filterAll', 'filterText', 'filterVoice'] as const

export function History({
  activeId,
  onOpen,
  onDeleted,
  className,
}: {
  activeId?: string
  onOpen: (id: string) => void
  onDeleted: (id: string) => void
  className?: string
}) {
  const t = useTranslations('Monny')
  const format = useFormatter()
  const now = useNow({ updateInterval: 60_000 })
  const client = useQueryClient()
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('filterAll')
  const [removal, setRemoval] = useState<ConversationSummary | null>(null)
  const { data, isError, refetch } = useQuery({
    queryKey: historyKey,
    queryFn: () => ListConversations(),
  })
  const remove = useMutation({
    mutationFn: (id: string) => DeleteConversation(id),
    onSuccess: async (_, id) => {
      setRemoval(null)
      onDeleted(id)
      await client.invalidateQueries({ queryKey: historyKey })
    },
    onError: () => toast.error(t('couldntDelete')),
  })

  const conversations = data?.filter(({ messages: [last] }) =>
    filter === 'filterAll' ? true : last?.voice === (filter === 'filterVoice'),
  )
  const name = (item: ConversationSummary) =>
    item.title || t('voiceConversation')

  return (
    <section className={cn('space-y-3', className)}>
      <h2 className="text-lg font-semibold">{t('history')}</h2>
      <div className="grid grid-cols-3 rounded-full bg-muted p-1">
        {FILTERS.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={filter === option}
            onClick={() => setFilter(option)}
            className={cn(
              'min-h-9 rounded-full px-2 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-500',
              filter === option
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {t(option)}
          </button>
        ))}
      </div>
      {isError && (
        <p className="text-sm text-muted-foreground">
          {t('couldntLoadHistory')}{' '}
          <button
            type="button"
            className="font-medium text-foreground underline"
            onClick={() => refetch()}
          >
            {t('tryAgain')}
          </button>
        </p>
      )}
      {!data && !isError && (
        <div className="space-y-2">
          <Skeleton className="h-14 rounded-2xl" />
          <Skeleton className="h-14 rounded-2xl" />
        </div>
      )}
      {conversations?.length === 0 && (
        <p className="rounded-3xl border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
          {t('noConversations')}
        </p>
      )}
      <ul className="space-y-1">
        {conversations?.map((item) => {
          const [last] = item.messages
          return (
            <li
              key={item.id}
              className={cn(
                'flex items-center rounded-2xl transition-colors hover:bg-muted/60',
                item.id === activeId && 'bg-violet-500/10',
              )}
            >
              <button
                type="button"
                aria-current={item.id === activeId || undefined}
                onClick={() => onOpen(item.id)}
                className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl p-2 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-500"
              >
                <span
                  className={cn(
                    'grid size-10 shrink-0 place-items-center rounded-full',
                    last?.voice
                      ? 'bg-fuchsia-500/15 text-fuchsia-700 dark:text-fuchsia-300'
                      : 'bg-violet-500/15 text-violet-700 dark:text-violet-300',
                  )}
                >
                  {last?.voice ? (
                    <Mic aria-label={t('filterVoice')} className="size-4" />
                  ) : (
                    <MessageCircle aria-hidden className="size-4" />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline gap-2">
                    <span className="truncate text-sm font-semibold">
                      {name(item)}
                    </span>
                    <span
                      suppressHydrationWarning
                      className="ml-auto shrink-0 text-xs text-muted-foreground"
                    >
                      {format.relativeTime(
                        // `now` só anda de minuto em minuto
                        Math.min(item.updatedAt.getTime(), now.getTime()),
                        { now, style: 'narrow' },
                      )}
                    </span>
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {last?.content.replaceAll('**', '')}
                  </span>
                </span>
              </button>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`${t('deleteConversation')}: ${name(item)}`}
                onClick={() => setRemoval(item)}
                className="size-10 shrink-0 text-muted-foreground"
              >
                <Trash2 aria-hidden className="size-4" />
              </Button>
            </li>
          )
        })}
      </ul>

      <AlertDialog
        open={Boolean(removal)}
        onOpenChange={(open) => !open && setRemoval(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t('deleteConversationQuestion')}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t('deleteConversationNote')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('cancel')}</AlertDialogCancel>
            <AlertDialogAction
              disabled={remove.isPending}
              onClick={(event) => {
                event.preventDefault()
                if (removal) remove.mutate(removal.id)
              }}
            >
              {t('delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  )
}
