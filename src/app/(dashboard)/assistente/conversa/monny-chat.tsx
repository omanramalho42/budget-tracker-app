'use client'

import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { ArrowLeft, AudioLines, SquarePen } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import { MonnyFace } from '@/components/monny'
import { usePlanGate, usePlansDialog } from '@/components/plans/plans-dialog'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { creditsKey, useCredits } from '@/hooks/use-credits'
import type { ChatEvent } from '@/lib/assistant/api'
import {
  ASSISTANT_PRESETS,
  type AssistantInput,
} from '@/lib/financial-assistant-rules'
import { monnyArt } from '@/lib/monny-art'
import { featureCredits } from '@/lib/plan-catalog'
import { cn } from '@/lib/utils'
import { playUiSound } from '@/lib/ui-sounds'

import { GetConversation } from '../../_actions/assistant-chat'
import { CreditsPill } from '../credits-pill'
import { takeHandoff } from '../handoff'
import { MonnyBanner } from '../monny-banner'
import { SUGGESTIONS } from '../suggestions'
import { CallPanel } from './call-panel'
import { Composer } from './composer'
import { History, historyKey } from './history'
import { MemoryDialog } from './memory-dialog'
import { MessageList, type ChatMessage } from './message-list'
import { useVoiceCall } from './use-voice-call'

const PATH = '/assistente/conversa'
const conversationKey = (id?: string) => ['monny', 'conversation', id] as const

/** Mensagens que ainda não vieram do servidor. */
type Pending = { conversationId?: string; messages: ChatMessage[] }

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

export function MonnyChat({
  firstName,
  focus,
}: {
  firstName: string | null
  focus: { id: string; name: string; kind: AssistantInput['kind'] } | null
}) {
  const t = useTranslations('Monny')
  const tErrors = useTranslations('AssistantErrors')
  const client = useQueryClient()
  const showPlans = usePlansDialog()
  const allowed = usePlanGate()
  // o endereço guarda a conversa aberta, então o botão voltar funciona
  const conversationId = useSearchParams().get('c') ?? undefined
  const { data: credits } = useCredits()
  const [text, setText] = useState('')
  const [pending, setPending] = useState<Pending | null>(null)
  const [callIn, setCallIn] = useState<{ conversationId?: string } | null>(null)

  const open = (id?: string, replace = false) => {
    const url = id ? `${PATH}?c=${id}` : PATH
    window.history[replace ? 'replaceState' : 'pushState'](null, '', url)
  }
  const refresh = async (id?: string) => {
    await Promise.all([
      client.invalidateQueries({ queryKey: creditsKey }),
      client.invalidateQueries({ queryKey: historyKey }),
      // buscada mesmo se a tela ainda não a mostrou
      id &&
        client.fetchQuery({
          queryKey: conversationKey(id),
          queryFn: () => GetConversation(id),
          staleTime: 0,
        }),
    ]).catch(() => {})
  }

  const callConversation = useRef<string>()
  const call = useVoiceCall({
    answerFailed: tErrors('couldntReachTheAssistantRightNow'),
    onStarted: (id) => {
      callConversation.current = id
      setCallIn({ conversationId: id })
      open(id, true)
    },
    onCredits: (value) => client.setQueryData(creditsKey, value),
    onProblem: (problem) => {
      if (problem.kind === 'callEnded') toast.info(t('callEnded'))
      else
        toast.error(
          problem.kind === 'server' ? problem.message : t(problem.kind),
        )
      if (!callConversation.current) setCallIn(null)
    },
    onOver: async () => {
      await refresh(callConversation.current)
      setCallIn(null)
    },
  })
  const calling = call.status !== 'off'

  const conversation = useQuery({
    queryKey: conversationKey(conversationId),
    queryFn: () => GetConversation(conversationId!),
    enabled: Boolean(conversationId) && !pending && !callIn,
  })

  const send = async (value: string) => {
    const question = value.trim()
    if (!question || pending || calling) return
    if (!(await allowed(featureCredits.chat))) return
    // o que foi digitado durante a conferência continua no campo
    setText((typed) => (typed.trim() === question ? '' : typed))
    let id = conversationId
    let answer = ''
    let failure: string | undefined
    let blocked = false
    const show = () =>
      setPending({
        conversationId: id,
        messages: [
          { id: 'question', role: 'user', content: question, voice: false },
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
      const response = await fetch('/api/assistant/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conversationId: id,
          assistantId: id ? undefined : focus?.id,
          text: question,
        }),
      })
      if (response.status === 402) blocked = true
      else if (!response.ok) {
        const body = await response.json().catch(() => null)
        failure = body?.error ?? t('connectionFailed')
      } else {
        for await (const event of readEvents(response)) {
          if (event.type === 'start') {
            if (!id && !new URLSearchParams(location.search).has('c'))
              open(event.conversationId, true)
            id = event.conversationId
          } else if (event.type === 'text') answer += event.text
          else if (event.type === 'error') failure = t('answerFailed')
          show()
        }
      }
    } catch {
      failure = t('connectionFailed')
    }
    if (blocked) showPlans('credits')
    if (answer && !failure && !blocked) playUiSound('ai-reply')
    if (failure) toast.error(failure)
    if (failure || blocked) {
      setText((typed) => typed || question)
    }
    await refresh(id)
    setPending(null)
  }

  const startCall = async () => {
    if (pending || calling || callIn) return
    if (!(await allowed(featureCredits.chat))) return
    if (credits && !credits.canUseVoice) {
      showPlans('voice')
      return
    }
    callConversation.current = undefined
    setCallIn({ conversationId })
    void call.start({
      conversationId,
      assistantId: conversationId ? undefined : focus?.id,
    })
  }

  // baixadas antes, para já estarem prontas quando ele pensar ou falar
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const { thinking, listening, speaking } = monnyArt().moods
    for (const animation of calling ? [listening, speaking] : [thinking])
      if (animation) new Image().src = animation
  }, [calling])

  // faz o que a pessoa pediu na página de análise
  const actions = useRef({ send, startCall })
  actions.current = { send, startCall }
  useEffect(() => {
    // espera o StrictMode montar de vez, para não pedir duas vezes
    const timer = window.setTimeout(() => {
      const { question, voice } = takeHandoff()
      if (question) void actions.current.send(question)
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
        client.removeQueries({ queryKey: conversationKey(id) })
        if (id === conversationId) open(undefined, true)
      }}
    />
  )

  return (
    <div
      data-fill-screen
      className="mx-auto flex h-full w-full max-w-screen-2xl overflow-hidden"
    >
      <aside className="hidden w-80 shrink-0 flex-col gap-4 overflow-y-auto border-r p-5 lg:flex">
        <Button
          onClick={() => open()}
          disabled={calling}
          className="h-12 shrink-0 gap-2 rounded-full bg-violet-600 text-white hover:bg-violet-700"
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
                aria-label={t('back')}
                disabled={calling}
                onClick={() => open()}
                className="-ml-2 size-11 shrink-0 rounded-full"
              >
                <ArrowLeft aria-hidden className="size-5" />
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
            levelRef={call.levelRef}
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
                  className="mt-2 h-11 gap-2 rounded-full bg-white px-5 font-semibold text-violet-800 hover:bg-violet-50"
                >
                  <AudioLines aria-hidden className="size-4" />
                  {t('talkLive')}
                </Button>
              </MonnyBanner>
              {focus && (
                <p className="w-fit rounded-full bg-violet-500/15 px-3 py-1.5 text-sm font-medium text-violet-800 dark:text-violet-200">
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
          />
        )}

        {!calling && (
          <Composer
            value={text}
            onChange={setText}
            onSend={() => send(text)}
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
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {cards.map(({ text, icon: Icon, color }) => (
        <li key={text}>
          <button
            type="button"
            onClick={() => onPick(text)}
            className="flex h-full w-full flex-col gap-3 rounded-3xl border bg-card p-3.5 text-left text-sm font-medium leading-snug shadow-sm transition hover:-translate-y-0.5 hover:border-violet-500/50 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-500 active:scale-[0.98] motion-reduce:transform-none"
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
