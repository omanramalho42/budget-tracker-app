'use client'

import { Brain, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import { MonnyFace } from '@/components/monny'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'

import { DeleteMemory, ListMemories } from '../../_actions/assistant-chat'

const memoryKey = ['monny', 'memories'] as const

/** O que o Monny lembra da pessoa, com a opção de apagar cada item. */
export function MemoryDialog() {
  const t = useTranslations('Monny')
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          aria-label={t('memory')}
          title={t('memory')}
          className="size-11 shrink-0 rounded-full"
        >
          <Brain aria-hidden className="size-5" />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85dvh] w-[calc(100%-2rem)] overflow-y-auto rounded-[28px]">
        <DialogHeader>
          <DialogTitle>{t('memory')}</DialogTitle>
          <DialogDescription>{t('memoryDescription')}</DialogDescription>
        </DialogHeader>
        <Memories />
      </DialogContent>
    </Dialog>
  )
}

function Memories() {
  const t = useTranslations('Monny')
  const client = useQueryClient()
  // a memória muda durante a conversa: busca de novo a cada abertura
  const { data, isPending } = useQuery({
    queryKey: memoryKey,
    queryFn: () => ListMemories(),
    staleTime: 0,
  })
  const remove = useMutation({
    mutationFn: (id: string) => DeleteMemory(id),
    onSuccess: () => client.invalidateQueries({ queryKey: memoryKey }),
    onError: () => toast.error(t('couldntDelete')),
  })
  if (isPending) return <Skeleton className="h-14 rounded-2xl" />
  if (data?.length === 0)
    return (
      <div className="flex flex-col items-center gap-3 rounded-3xl bg-muted/50 px-6 py-8 text-center text-sm text-muted-foreground">
        <MonnyFace className="size-16" />
        {t('noMemories')}
      </div>
    )
  return (
    <ul className="space-y-2">
      {data?.map(({ id, content }) => (
        <li
          key={id}
          className="flex items-center gap-3 rounded-2xl bg-muted/50 py-1 pl-4 pr-1 text-sm"
        >
          <Brain
            aria-hidden
            className="size-4 shrink-0 text-violet-600 dark:text-violet-300"
          />
          <span className="min-w-0 flex-1 break-words py-2">{content}</span>
          <Button
            variant="ghost"
            size="icon"
            disabled={remove.isPending}
            aria-label={t('forget', { fact: content })}
            onClick={() => remove.mutate(id)}
            className="size-10 shrink-0 text-muted-foreground"
          >
            <X aria-hidden className="size-4" />
          </Button>
        </li>
      ))}
    </ul>
  )
}
