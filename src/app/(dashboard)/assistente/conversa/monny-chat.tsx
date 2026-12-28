'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { ArrowLeft, AudioLines, ChevronDown, SquarePen } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import { MonnyFace } from '@/components/monny'
import { CHAT_PATH, useCall } from '@/components/monny-call/voice-call-provider'
import { usePlanGate, usePlansDialog } from '@/components/plans/plans-dialog'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { conversationKey, refreshConversation } from '@/hooks/use-conversation'
import { useCredits } from '@/hooks/use-credits'
import type { ChatEvent } from '@/lib/assistant/api'
import { prepareUploads } from '@/lib/compress-image'
import {
  ASSISTANT_PRESETS,
  type AssistantInput,
} from '@/lib/financial-assistant-rules'
import { monnyArt } from '@/lib/monny-art'
import { featureCredits } from '@/lib/plan-catalog'
import { cn } from '@/lib/utils'
import { playUiSound, primeUiSound } from '@/lib/ui-sounds'

import { GetConversation } from '../../_actions/assistant-chat'
import { CreditsPill } from '../credits-pill'
import { takeHandoff, takePhotoHandoff } from '../handoff'
import { MonnyBanner } from '../monny-banner'
import { SUGGESTIONS } from '../suggestions'
import { CallPanel } from './call-panel'
import { Composer } from './composer'
import { History } from './history'
import { MemoryDialog } from './memory-dialog'
import { MessageList, type ChatMessage } from './message-list'

/** Mensagens que ainda não vieram do servidor. */
type Pending = { conversationId?: string; messages: ChatMessage[] }

/** Foto anexada, com o endereço que a mostra neste aparelho. */
type Attachment = { file: File; url: string }

/** Lê a resposta do chat, um JSON por linha. */
async function* readEvents(response: Response): AsyncGenerator<ChatEvent> {
  const reader = response.body!.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) return
    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split('\n')
    buffer = lines.pop() ?? ''
    for (const line of lines) yield JSON.parse(line)
  }
}

/** Foto que não pôde ser preparada, com o motivo para mostrar. */
class UploadError extends Error {}

export function MonnyChat({
  firstName,
  focus,
}: {
  firstName: string | null
  focus: { id: string; name: string; kind: AssistantInput['kind'] } | null
}) {
  const t = useTranslations('Monny')
  const tErrors = useTranslations('AssistantErrors')
  const tUploads = useTranslations('Uploads')
  const client = useQueryClient()
  const router = useRouter()
  const showPlans = usePlansDialog()
  const allowed = usePlanGate()
  // o endereço guarda a conversa aberta, então o botão voltar funciona
  const conversationId = useSearchParams().get('c') ?? undefined
  const { data: credits } = useCredits()
  const [text, setText] = useState('')
  const [photo, setPhoto] = useState<Attachment | null>(null)
  const [pending, setPending] = useState<Pending | null>(null)

  const open = (id?: string, replace = false) => {
    const url = id ? `${CHAT_PATH}?c=${id}` : CHAT_PATH
    window.history[replace ? 'replaceState' : 'pushState'](null, '', url)
  }
  const call = useCall()
  const { calling, callIn } = call
  // ao voltar para cá, a tela é a da conversa que está na chamada
  const calledId = calling ? callIn?.conversationId : undefined
  useEffect(() => {
    if (calledId && calledId !== conversationId)
      window.history.replaceState(null, '', `${CHAT_PATH}?c=${calledId}`)
  }, [calledId, conversationId])

  const conversation = useQuery({
    queryKey: conversationKey(conversationId),
    queryFn: () => GetConversation(conversationId!),
    enabled: Boolean(conversationId) && !pending && !callIn,
  })

  const attach = (file: File | null) => {
    if (file && !file.type.startsWith('image/')) {
      toast.error(t('photoOnlyImages'), { position: 'top-center' })
      return
    }
    if (photo) URL.revokeObjectURL(photo.url)
    setPhoto(file && { file, url: URL.createObjectURL(file) })
  }

  /** Envia o texto, com a foto anexada se houver, ou o áudio gravado. */
  const send = async (value: string | Blob, attached?: Attachment | null) => {
    const audio = value instanceof Blob ? value : null
    const caption = value instanceof Blob ? '' : value.trim()
    let question = audio
      ? t('hearingAudio')
      : caption || (attached ? t('photoSent') : '')
    if (!question || pending || calling) return
    // antes de qualquer espera: o som da resposta depende deste toque
    primeUiSound('ai-reply')
    const cost = attached
      ? featureCredits.scan + (caption ? featureCredits.chat : 0)
      : featureCredits[audio ? 'chatAudio' : 'chat']
    if (!(await allowed(cost))) return
    // o que foi digitado durante a conferência continua no campo
    setText((typed) => (typed.trim() === question ? '' : typed))
    if (attached) setPhoto(null)
    let id = conversationId
    let answer = ''
    let reaction: string | undefined
    let failure: string | undefined
    let blocked = false
    // depois disso a foto já está na conversa, e não volta para o campo
    let received = false
    let silent = false
    const show = () =>
      setPending({
        conversationId: id,
        messages: [
          {
            id: 'question',
            role: 'user',
            content: question,
            voice: Boolean(audio),
            reaction,
            photoUrl: attached?.url,
          },
          ...(answer
            ? [
                {
                  id: 'answer',
                  role: 'assistant',
                  content: answer,
                  voice: false,
                },
              ]
            : []),
        ],
      })
    show()
    try {
      const target = {
        ...(id && { conversationId: id }),
        ...(!id && focus && { assistantId: focus.id }),
      }
      let request: RequestInit
      if (audio) {
        const form = new FormData()
        for (const [name, field] of Object.entries(target))
          form.append(name, field)
        form.append('audio', audio)
        request = { body: form }
      } else if (attached) {
        // reduz fotos grandes antes de enviar
        const prepared = await prepareUploads([attached.file], tUploads)
        if ('error' in prepared) throw new UploadError(prepared.error)
        const form = new FormData()
        for (const [name, field] of Object.entries(target))
          form.append(name, field)
        form.append('text', caption)
        form.append('photo', prepared.files[0])
        request = { body: form }
      } else
        request = {
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...target, text: question }),
        }
      const response = await fetch('/api/assistant/chat', {
        method: 'POST',
        ...request,
      })
      if (response.status === 402) blocked = true
      else if (!response.ok) {
        silent = response.status === 422
        const body = await response.json().catch(() => null)
        failure = body?.error ?? t('connectionFailed')
      } else {
        for await (const event of readEvents(response)) {
          if (event.type === 'start') {
            received = true
            if (!id && !new URLSearchParams(location.search).has('c'))
              open(event.conversationId, true)
            id = event.conversationId
            question = event.heard ?? question
          } else if (event.type === 'text') {
            if (!answer) playUiSound('ai-reply')
            answer += event.text
          } else if (event.type === 'reaction') reaction = event.emoji
          else if (event.type === 'error') failure = t('answerFailed')
          show()
        }
      }
    } catch (error) {
      failure =
        error instanceof UploadError ? error.message : t('connectionFailed')
    }
    if (blocked) showPlans('credits')
    if (failure)
      toast.error(failure, {
        // embaixo, o aviso cobriria o campo e o microfone no celular
        position: 'top-center',
        // o áudio não volta para o campo, então o aviso o envia de novo
        ...(audio &&
          !silent && {
            duration: 15_000,
            action: {
              label: t('tryAgain'),
              onClick: () => void actions.current.send(audio),
            },
          }),
      })
    const retry = Boolean(failure || blocked) && !(attached && received)
    if (!audio && retry) setText((typed) => typed || caption)
    if (attached && retry) setPhoto((current) => current ?? attached)
    await refreshConversation(client, id)
    setPending(null)
    if (attached && !retry) URL.revokeObjectURL(attached.url)
  }

  const startCall = async () => {
    if (pending || calling || callIn) return
    if (!(await allowed(featureCredits.chat))) return
    if (credits && !credits.canUseVoice) {
      showPlans('voice')
      return
    }
    call.begin({
      conversationId,
      assistantId: conversationId ? undefined : focus?.id,
    })
  }

  // baixadas antes, para já estarem prontas quando ele pensar ou falar
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const { moods } = monnyArt()
    for (const animation of calling ? Object.values(moods) : [moods.thinking])
      if (animation) new Image().src = animation
  }, [calling])

  // faz o que a pessoa pediu na página de análise
  const actions = useRef({ send, startCall, attach, calling })
  actions.current = { send, startCall, attach, calling }
  useEffect(() => {
    // espera o StrictMode montar de vez, para não pedir duas vezes
    const timer = window.setTimeout(() => {
      const { question, voice } = takeHandoff()
      const waiting = takePhotoHandoff()
      if (waiting) actions.current.attach(waiting)
      // durante a chamada ela fica no campo, para depois
      if (question && actions.current.calling) setText(question)
      else if (question) void actions.current.send(question)
      else if (voice) void actions.current.startCall()
    })
    return () => window.clearTimeout(timer)
  }, [])

  const mine = pending?.conversationId === conversationId ? pending : null
  const spoken: ChatMessage[] =
    callIn && callIn.conversationId === conversationId
      ? call.turns.map((turn, index) => ({
          ...turn,
          id: `turn-${index}`,
          voice: true,
        }))
      : []
  const saved: ChatMessage[] = conversation.data?.messages ?? []
  const messages = [...saved, ...(mine?.messages ?? []), ...spoken]
  const missing = conversation.isError || conversation.data === null
  const home = !conversationId && !mine && !calling && !messages.length

  const history = (className?: string) => (
    <History
      className={className}
      activeId={conversationId}
      onOpen={(id) => !calling && open(id)}
      onDeleted={(id) => {
        if (id === calledId) call.stop()
        client.removeQueries({ queryKey: conversationKey(id) })
        if (id === conversationId) open(undefined, true)
      }}
    />
  )

  return (
    <div
      data-fill-screen
      data-tour="page"
      className="mx-auto flex h-full w-full max-w-screen-2xl overflow-hidden"
    >
      <aside className="hidden w-80 shrink-0 flex-col gap-4 overflow-y-auto border-r p-5 lg:flex">
        <Button
          onClick={() => open()}
          disabled={calling}
          className="h-12 shrink-0 gap-2 rounded-xl"
        >
          <SquarePen aria-hidden className="size-4" />
          {t('newConversation')}
        </Button>
        {history()}
      </aside>

      <section className="flex min-w-0 flex-1 flex-col bg-[radial-gradient(90%_45%_at_50%_0%,rgb(139_92_246/0.14),transparent)]">
        <header
          className={cn(
            'flex shrink-0 items-center gap-2 px-4 py-3',
            home
              ? 'mx-auto w-full max-w-3xl'
              : !calling && 'border-b bg-background/60',
          )}
        >
          {home ? (
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-2xl font-bold tracking-tight">
                {firstName ? t('hiName', { name: firstName }) : t('hi')}
              </h1>
              <p className="text-sm text-muted-foreground">
                {t('howCanIHelp')}
              </p>
            </div>
          ) : (
            <>
              <Button
                variant="ghost"
                size="icon"
                aria-label={calling ? t('minimizeCall') : t('back')}
                title={calling ? t('minimizeCall') : undefined}
                onClick={() => (calling ? router.push('/') : open())}
                className="-ml-2 size-11 shrink-0 rounded-full"
              >
                {calling ? (
                  <ChevronDown aria-hidden className="size-6" />
                ) : (
                  <ArrowLeft aria-hidden className="size-5" />
                )}
              </Button>
              {!calling && (
                <MonnyFace className="hidden size-9 min-[360px]:block" />
              )}
              <h1 className="min-w-0 flex-1 truncate font-semibold">
                {conversation.data?.title ||
                  (calling ? t('voiceConversation') : t('talkToMonny'))}
              </h1>
            </>
          )}
          <CreditsPill short className="min-h-11 px-3.5 text-sm" />
          <MemoryDialog />
        </header>

        {calling ? (
          <CallPanel
            status={call.status}
            muted={call.muted}
            startedAt={call.startedAt}
            messages={spoken}
            onMute={call.toggleMute}
            onEnd={call.stop}
          />
        ) : home ? (
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain [mask-image:linear-gradient(to_bottom,black_calc(100%-24px),transparent)]">
            <div className="mx-auto w-full max-w-3xl space-y-5 px-4 pb-6 pt-1">
              <MonnyBanner
                title={t('heroTitle')}
                description={t('heroDescription')}
                greeting={t('hello')}
              >
                <Button
                  onClick={startCall}
                  className="mt-2 h-11 gap-2 rounded-xl bg-primary px-5 font-semibold text-primary-foreground hover:bg-primary/90"
                >
                  <AudioLines aria-hidden className="size-4" />
                  {t('talkLive')}
                </Button>
              </MonnyBanner>
              {focus && (
                <p className="w-fit rounded-full bg-primary/10 px-3 py-1.5 text-sm font-medium text-primary">
                  {t('focus', { name: focus.name })}
                </p>
              )}
              <Suggestions focus={focus} onPick={send} />
              {history('lg:hidden')}
            </div>
          </div>
        ) : missing ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
            <p>
              {conversation.isError
                ? t('connectionFailed')
                : tErrors('conversationNotFound')}
            </p>
            <Button
              variant="outline"
              className="rounded-full"
              onClick={() =>
                conversation.isError ? conversation.refetch() : open()
              }
            >
              {conversation.isError ? t('tryAgain') : t('newConversation')}
            </Button>
          </div>
        ) : !messages.length ? (
          <div className="mx-auto w-full max-w-3xl flex-1 space-y-4 px-4 py-5">
            <Skeleton className="ml-auto h-12 w-2/3 rounded-3xl" />
            <Skeleton className="h-24 w-4/5 rounded-3xl" />
          </div>
        ) : (
          <MessageList
            messages={messages}
            thinking={Boolean(mine) && mine?.messages.length === 1}
            onAsk={pending ? undefined : send}
          />
        )}

        {!calling && (
          <Composer
            value={text}
            onChange={setText}
            onSend={() => send(text, photo)}
            photo={photo?.url}
            onPhoto={attach}
            onAudio={send}
            onCall={startCall}
            busy={Boolean(pending) || Boolean(callIn)}
          />
        )}
      </section>
    </div>
  )
}

function Suggestions({
  focus,
  onPick,
}: {
  focus: { kind: AssistantInput['kind'] } | null
  onPick: (text: string) => void
}) {
  const t = useTranslations('Monny')
  const tPresets = useTranslations('AssistantPresets')
  const cards = SUGGESTIONS.map(({ text, ...style }, index) => ({
    ...style,
    text:
      focus && index === 0
        ? tPresets(ASSISTANT_PRESETS[focus.kind].question)
        : t(text),
  }))
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {cards.map(({ text, icon: Icon, color }) => (
        <li key={text}>
          <button
            type="button"
            onClick={() => onPick(text)}
            className="flex h-full w-full flex-col gap-3 rounded-2xl border bg-card p-3.5 text-left text-sm font-medium leading-snug shadow-sm transition hover:border-primary/50 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring active:scale-[0.98] motion-reduce:transform-none"
          >
            <span className={cn('w-fit rounded-xl p-2', color)}>
              <Icon aria-hidden className="size-5" />
            </span>
            {text}
          </button>
        </li>
      ))}
    </ul>
  )
}
