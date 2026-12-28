'use client'

import { Fragment, useEffect, useRef } from 'react'
import { Mic } from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'

import { Monny, MonnyFace } from '@/components/monny'
import { ASSISTANT_NAME } from '@/lib/assistant/config'
import type { DocumentView } from '@/lib/assistant/document-view'
import { receiptPhotoAt } from '@/lib/receipt-photos'
import { cn } from '@/lib/utils'

import type {
  SavedReminderDraft,
  ShownReceipt,
} from '../../_actions/assistant-chat'
import { ChatPhoto } from './chat-photo'
import { DocumentDraftCard } from './document-draft-card'
import { PurchaseCard } from './purchase-card'
import { ReceiptPhoto } from './receipt-photo'
import { ReminderDraftCard } from './reminder-draft-card'

export type ChatMessage = {
  id: string
  role: string
  content: string
  voice: boolean
  /** Emoji com que o Monny reagiu, nas mensagens da pessoa. */
  reaction?: string | null
  /** Foto que a pessoa anexou. */
  photoUrl?: string | null
  createdAt?: Date
  reminderDrafts?: SavedReminderDraft[]
  receipts?: ShownReceipt[]
  purchases?: { id: string }[]
  documents?: DocumentView[]
}

/** Só **negrito** e listas com "- ", que é o que o Monny usa. */
function FormattedText({ text }: { text: string }) {
  const bold = (line: string) =>
    line
      .split(/\*\*(.+?)\*\*/g)
      .map((part, index) =>
        index % 2 ? (
          <strong key={index}>{part}</strong>
        ) : (
          <Fragment key={index}>{part}</Fragment>
        ),
      )
  const blocks: { list: boolean; lines: string[] }[] = []
  for (const line of text.split('\n')) {
    const item = line.match(/^\s*[-•]\s+(.*)$/)
    const last = blocks.at(-1)
    if (item) {
      if (last?.list) last.lines.push(item[1])
      else blocks.push({ list: true, lines: [item[1]] })
    } else if (line.trim()) blocks.push({ list: false, lines: [line] })
  }
  return (
    <div className="space-y-2">
      {blocks.map(({ list, lines }, index) =>
        list ? (
          <ul key={index} className="list-disc space-y-1 pl-5">
            {lines.map((line, item) => (
              <li key={item}>{bold(line)}</li>
            ))}
          </ul>
        ) : (
          <p key={index}>{bold(lines[0])}</p>
        ),
      )}
    </div>
  )
}

export function MessageList({
  messages,
  thinking,
  onAsk,
  className,
}: {
  messages: ChatMessage[]
  thinking: boolean
  /** Envia uma sugestão dos cartões como pergunta. */
  onAsk?: (text: string) => void
  className?: string
}) {
  const t = useTranslations('Monny')
  const format = useFormatter()
  const listRef = useRef<HTMLDivElement>(null)
  const follow = useRef(true)
  const last = messages.at(-1)

  // rola só a lista: scrollIntoView moveria a página inteira no celular
  useEffect(() => {
    const list = listRef.current
    if (list && (follow.current || last?.role === 'user'))
      list.scrollTop = list.scrollHeight
    // as fotos e os cartões chegam depois do texto, na mesma mensagem
  }, [
    last?.content,
    last?.role,
    last?.receipts?.length,
    last?.reminderDrafts?.length,
    last?.purchases?.length,
    last?.documents?.length,
    messages.at(-2)?.reaction,
    messages.length,
    thinking,
  ])

  return (
    <div
      ref={listRef}
      role="log"
      aria-live="polite"
      onScroll={({ currentTarget: list }) => {
        follow.current =
          list.scrollHeight - list.scrollTop - list.clientHeight < 80
      }}
      className={cn(
        // as mensagens somem aos poucos na borda, em vez de cortadas
        'min-h-0 flex-1 overflow-y-auto overscroll-contain [mask-image:linear-gradient(to_bottom,transparent,black_20px,black_calc(100%-20px),transparent)]',
        className,
      )}
    >
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-4 py-5">
        {messages.map((message) =>
          message.role === 'user' ? (
            <div
              key={message.id}
              className={cn(
                'relative ml-auto max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-primary px-4 py-3 text-[15px] leading-relaxed text-primary-foreground',
                // a reação fica metade para fora do balão
                message.reaction && 'mb-3 min-w-16',
              )}
            >
              {message.voice && (
                <span className="mb-1 flex items-center gap-1 text-xs text-violet-100">
                  <Mic aria-hidden className="size-3" />
                  {t('spoken')}
                </span>
              )}
              {message.photoUrl && <SentPhoto url={message.photoUrl} />}
              {message.content}
              {message.reaction && (
                <span
                  role="img"
                  aria-label={t('reacted', { emoji: message.reaction })}
                  className={cn(
                    'absolute -bottom-4 left-3 flex h-7 items-center rounded-full border bg-card px-2 text-base leading-none shadow-sm',
                    // só quando chega, e não ao abrir uma conversa antiga
                    message.id === 'question' &&
                      'duration-300 animate-in zoom-in-0 motion-reduce:animate-none',
                  )}
                >
                  {message.reaction}
                </span>
              )}
            </div>
          ) : (
            <div
              key={message.id}
              className={cn(
                'space-y-1.5',
                // o cartão de compra tem um carrossel e usa a largura toda
                message.purchases?.length ? 'w-full' : 'w-fit max-w-[92%]',
              )}
            >
              <AssistantName
                voice={message.voice}
                time={
                  message.createdAt &&
                  format.dateTime(message.createdAt, {
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                }
              />
              <div className="break-words rounded-3xl rounded-tl-md border bg-card px-4 py-3 text-[15px] leading-relaxed shadow-sm">
                <FormattedText text={message.content} />
              </div>
              {message.documents?.map((draft) => (
                <DocumentDraftCard key={draft.id} draft={draft} />
              ))}
              {message.reminderDrafts?.map((draft) => (
                <ReminderDraftCard key={draft.id} draft={draft} />
              ))}
              {message.purchases?.map(({ id }) => (
                <PurchaseCard key={id} id={id} onAsk={onAsk} />
              ))}
              {message.receipts?.map((receipt) => (
                <ReceiptPhoto key={receipt.id} receipt={receipt} />
              ))}
            </div>
          ),
        )}
        {thinking && (
          <div className="flex items-center gap-3">
            <Monny mood="thinking" className="h-24 w-36 shrink-0" />
            <span className="text-sm text-muted-foreground">
              {t(last?.photoUrl ? 'readingPhoto' : 'thinking')}
            </span>
          </div>
        )}
      </div>
    </div>
  )
}

/** A foto no balão da pessoa. O toque abre em tamanho grande. */
function SentPhoto({ url }: { url: string }) {
  const photo = (src: string) => (
    <ChatPhoto src={src} className="h-60 w-52 max-w-full rounded-xl" />
  )
  // ainda no aparelho, enquanto é enviada
  if (url.startsWith('blob:')) return <div className="mb-2">{photo(url)}</div>
  return (
    <a
      href={receiptPhotoAt(url, 2000)}
      target="_blank"
      rel="noopener noreferrer"
      className="mb-2 block rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
    >
      {photo(receiptPhotoAt(url, 800))}
    </a>
  )
}

function AssistantName({ voice, time }: { voice: boolean; time?: string }) {
  const t = useTranslations('Monny')
  return (
    <div className="flex items-center gap-2 text-sm">
      <MonnyFace className="size-8" />
      <span className="font-semibold">{ASSISTANT_NAME}</span>
      {voice && (
        <Mic
          aria-label={t('spoken')}
          className="size-3 text-muted-foreground"
        />
      )}
      {time && (
        <span
          suppressHydrationWarning
          className="text-xs text-muted-foreground"
        >
          {time}
        </span>
      )}
    </div>
  )
}
