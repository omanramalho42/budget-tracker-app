'use client'

import { useTranslations } from 'next-intl'
import { useEffect, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bell, Bot, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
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
import { Input } from '@/components/ui/input'
import { Progress } from '@/components/ui/progress'
import {
  ASSISTANT_KINDS,
  ASSISTANT_PRESETS,
  assistantInput,
  type AssistantInput,
} from '@/lib/financial-assistant-rules'
import {
  DeleteCustomAssistant,
  SaveCustomAssistant,
  SetCustomAssistantEnabled,
} from '../_actions/assistant'
import { useCategoryName } from '@/hooks/use-category-name'
import type { getCustomAssistants } from '@/lib/financial-assistants'
import {
  CreationTabs,
  creationEvent,
  requestCreation,
  type CreationView,
} from './creation-tabs'

const queryKey = ['assistant', 'custom'] as const
type Portfolio = Awaited<ReturnType<typeof getCustomAssistants>>
type Assistant = Portfolio['assistants'][number]

function useCustomAssistants() {
  const t = useTranslations('CustomAssistants')
  return useQuery({
    queryKey,
    queryFn: async ({ signal }): Promise<Portfolio> => {
      const deadline = AbortSignal.timeout(15_000)
      try {
        const response = await fetch('/api/assistants', {
          cache: 'no-store',
          signal: AbortSignal.any([signal, deadline]),
        })
        if (response.redirected) throw new Error(t('pleaseSignInAgain'))
        if (!response.ok) {
          const body = await response.json().catch(() => null)
          throw new Error(body?.error || t('couldntLoadTheAssistants'))
        }
        return await response.json()
      } catch (error) {
        if (deadline.aborted)
          throw new Error(
            'A consulta aos assistentes demorou demais. Tente novamente.',
          )
        if (error instanceof TypeError)
          throw new Error(t('checkYourConnectionAndTryAgain'))
        throw error
      }
    },
    retry: false,
    networkMode: 'always',
    refetchInterval: 60_000,
  })
}

export function AssistantAlerts() {
  const t = useTranslations('CustomAssistants')
  const { data } = useCustomAssistants()
  const alerts =
    data?.assistants.filter(({ status }) => status.level !== 'normal') ?? []
  if (!alerts.length) return null
  return (
    <Card className="border-amber-500/40">
      <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex items-start gap-3">
          <Bell className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
          <div>
            <p className="font-medium">{t('alertsFromYourAssistants')}</p>
            <p className="text-sm text-muted-foreground">
              {alerts.find((assistant) => assistant.status.level === 'high')
                ?.status.message ?? alerts[0].status.message}
            </p>
          </div>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href="/assistente#meus-assistentes">
            {t('viewAlerts', { count: alerts.length })}
          </Link>
        </Button>
      </CardContent>
    </Card>
  )
}

export default function CustomAssistants() {
  const t = useTranslations('CustomAssistants')
  const tPresets = useTranslations('AssistantPresets')
  const { data, isLoading, isError, error, isFetching, refetch } =
    useCustomAssistants()
  const client = useQueryClient()
  const [editor, setEditor] = useState<Assistant | 'new' | null>(null)
  useEffect(() => {
    const handleCreation = (event: Event) => {
      const request = (
        event as CustomEvent<{ view: CreationView; handled: boolean }>
      ).detail
      if (request.view !== 'assistant' || !data) return
      request.handled = true
      setEditor('new')
    }
    window.addEventListener(creationEvent, handleCreation)
    return () => window.removeEventListener(creationEvent, handleCreation)
  }, [data])
  useEffect(() => {
    if (!data) return
    const url = new URL(window.location.href)
    if (url.searchParams.get('criar') !== 'teto') return
    setEditor('new')
    url.searchParams.delete('criar')
    window.history.replaceState(
      window.history.state,
      '',
      url.pathname + url.search + url.hash,
    )
  }, [data])
  const [removal, setRemoval] = useState<Assistant | null>(null)
  const toggle = useMutation({
    mutationFn: (assistant: Assistant) =>
      SetCustomAssistantEnabled(assistant.id, !assistant.enabled),
    onSuccess: () => client.invalidateQueries({ queryKey }),
    onError: () => toast.error(t('couldntUpdateTheAssistant')),
  })
  const remove = useMutation({
    mutationFn: (id: string) => DeleteCustomAssistant(id),
    onSuccess: async () => {
      setRemoval(null)
      await client.invalidateQueries({ queryKey })
      toast.success(t('assistantDeleted'))
    },
    onError: () => toast.error(t('couldntDeleteTheAssistant')),
  })

  return (
    <Card id="meus-assistentes" className="scroll-mt-20">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
        <div className="space-y-1">
          <CardTitle>{t('myAssistants')}</CardTitle>
          <CardDescription>
            {t('setUpRemindersForBudgetsSpending')}
          </CardDescription>
        </div>
        <Button type="button" disabled={!data} onClick={() => setEditor('new')}>
          <Plus className="mr-2 h-4 w-4" /> {t('createAssistant')}
        </Button>
      </CardHeader>
      <CardContent>
        {isLoading && (
          <p className="text-sm text-muted-foreground">
            {t('loadingAssistants')}
          </p>
        )}
        {isError && (
          <div className="space-y-2">
            <p role="alert" className="text-sm text-muted-foreground">
              {error.message}
            </p>
            <Button
              variant="outline"
              disabled={isFetching}
              onClick={() => refetch()}
            >
              {isFetching ? t('checking') : t('tryLoadingAgain')}
            </Button>
          </div>
        )}
        {data?.assistants.length === 0 && (
          <p className="text-sm text-muted-foreground">
            {t('youCanCreateForExampleAn')}
          </p>
        )}
        <div className="grid gap-3 lg:grid-cols-2 xl:grid-cols-3">
          {data?.assistants.map((assistant) => (
            <article
              key={assistant.id}
              className="flex flex-col gap-3 rounded-lg border p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="break-words font-semibold">
                    {assistant.name}
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    {tPresets(ASSISTANT_PRESETS[assistant.kind].label)}
                  </p>
                </div>
                <Badge
                  variant={
                    assistant.status.level === 'high'
                      ? 'destructive'
                      : 'secondary'
                  }
                >
                  {!assistant.enabled
                    ? t('paused')
                    : assistant.status.level === 'warning'
                      ? t('warning')
                      : assistant.status.level === 'high'
                        ? t('atTheLimit')
                        : t('active')}
                </Badge>
              </div>
              <p
                className="text-sm"
                role={
                  assistant.status.level !== 'normal' ? 'status' : undefined
                }
              >
                {assistant.status.message}
              </p>
              {assistant.status.percent !== undefined && (
                <Progress
                  aria-label={t('budgetUsed')}
                  value={Math.min(100, Math.max(0, assistant.status.percent))}
                />
              )}
              <div className="mt-auto flex flex-wrap gap-1">
                <Button size="sm" variant="outline" asChild>
                  <Link
                    href={`/assistente/conversa?assistente=${assistant.id}`}
                  >
                    <Bot className="mr-1 h-4 w-4" /> {t('chat')}
                  </Link>
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setEditor(assistant)}
                >
                  {t('edit')}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={toggle.isPending}
                  onClick={() => toggle.mutate(assistant)}
                >
                  {assistant.enabled ? t('pause') : t('activate')}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setRemoval(assistant)}
                >
                  {t('delete')}
                </Button>
              </div>
            </article>
          ))}
        </div>
      </CardContent>
      {editor && data && (
        <AssistantEditor
          assistant={editor === 'new' ? undefined : editor}
          data={data}
          onClose={() => setEditor(null)}
        />
      )}
      <AlertDialog
        open={Boolean(removal)}
        onOpenChange={(open) => {
          if (!open && !remove.isPending) setRemoval(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t('deleteTitle', { name: removal?.name ?? '' })}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t('thisAlertSetupWillBeRemoved')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={remove.isPending}>
              {t('cancel')}
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={remove.isPending}
              onClick={(event) => {
                event.preventDefault()
                if (removal) remove.mutate(removal.id)
              }}
            >
              {remove.isPending ? t('deleting') : t('delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  )
}

function AssistantEditor({
  assistant,
  data,
  onClose,
}: {
  assistant?: Assistant
  data: Portfolio
  onClose: () => void
}) {
  const t = useTranslations('CustomAssistants')
  const tPresets = useTranslations('AssistantPresets')
  const categoryName = useCategoryName()
  const client = useQueryClient()
  const [kind, setKind] = useState(assistant?.kind ?? 'CATEGORY_BUDGET')
  const [name, setName] = useState(
    assistant?.name ?? tPresets(ASSISTANT_PRESETS[kind].name),
  )
  const [categoryId, setCategoryId] = useState(assistant?.categoryId ?? '')
  const [threshold, setThreshold] = useState(
    String(assistant?.threshold ?? ASSISTANT_PRESETS[kind].threshold),
  )
  const [limit, setLimit] = useState(
    assistant?.limitCents && assistant.currency === data.currency
      ? String(assistant.limitCents / 100)
      : '',
  )
  const [error, setError] = useState('')
  const preset = ASSISTANT_PRESETS[kind]
  const requiresCategory = kind !== 'UPCOMING_RECURRING'
  const save = useMutation({
    mutationFn: (input: AssistantInput) => SaveCustomAssistant(input),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey })
      toast.success(t('assistantSaved'))
      onClose()
    },
    onError: () => setError(t('couldntSaveCheckTheSettingsAnd')),
  })

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const result = assistantInput.safeParse({
      id: assistant?.id,
      kind,
      name,
      enabled: assistant?.enabled ?? true,
      categoryId: requiresCategory ? categoryId || null : null,
      limitCents:
        kind === 'CATEGORY_BUDGET' && limit
          ? Math.round(Number(limit) * 100)
          : null,
      threshold: Number(threshold),
    })
    if (!result.success) {
      const message = result.error.issues[0]?.message as Parameters<
        typeof tPresets
      >[0]
      setError(tPresets.has(message) ? tPresets(message) : t('checkTheFields'))
      return
    }
    setError('')
    save.mutate(result.data)
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !save.isPending) onClose()
      }}
    >
      <DialogContent className="flex max-h-[min(94dvh,900px)] w-[calc(100vw-1rem)] max-w-2xl flex-col gap-0 overflow-hidden rounded-2xl border-border/80 bg-card p-0 shadow-2xl">
        {!assistant && (
          <CreationTabs
            active="assistant"
            disabled={save.isPending}
            onSelect={(view) => {
              if (view !== 'assistant' && requestCreation(view)) onClose()
            }}
          />
        )}
        <DialogHeader className="shrink-0 border-b px-5 py-5 pr-12 text-left sm:px-7">
          <DialogTitle>
            {assistant ? t('editAssistant') : t('createAssistant')}
          </DialogTitle>
          <DialogDescription>
            {t('alertsAppearOnTheDashboardAnd')}
          </DialogDescription>
        </DialogHeader>
        <form className="flex min-h-0 flex-1 flex-col" onSubmit={submit}>
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-7">
            <label className="block space-y-1 text-sm">
              <span>{t('whatToTrack')}</span>
              <select
                className="h-10 w-full rounded-md border bg-background px-3 text-base md:text-sm"
                value={kind}
                onChange={(event) => {
                  const next = event.target.value as AssistantInput['kind']
                  if (name === tPresets(preset.name))
                    setName(tPresets(ASSISTANT_PRESETS[next].name))
                  setKind(next)
                  setThreshold(String(ASSISTANT_PRESETS[next].threshold))
                }}
              >
                {ASSISTANT_KINDS.map((value) => (
                  <option key={value} value={value}>
                    {tPresets(ASSISTANT_PRESETS[value].label)}
                  </option>
                ))}
              </select>
              <span className="block text-xs font-normal text-muted-foreground">
                {tPresets(preset.question)}
              </span>
            </label>
            <label className="block space-y-1 text-sm">
              <span>{t('name')}</span>
              <Input
                required
                maxLength={80}
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              {requiresCategory && (
                <label className="block space-y-1 text-sm">
                  <span>{t('expenseCategory')}</span>
                  <select
                    required
                    className="h-10 w-full rounded-md border bg-background px-3 text-base md:text-sm"
                    value={categoryId}
                    onChange={(event) => setCategoryId(event.target.value)}
                  >
                    <option value="">{t('selectACategory')}</option>
                    {data.categories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.icon} {categoryName(category.name)}
                      </option>
                    ))}
                  </select>
                  {data.categories.length === 0 && (
                    <Link
                      href="/manage"
                      className="block text-sm text-primary underline"
                    >
                      {t('createACategoryInManage')}
                    </Link>
                  )}
                </label>
              )}
              {kind === 'CATEGORY_BUDGET' && (
                <label className="block space-y-1 text-sm">
                  <span>{t('monthlyLimit', { currency: data.currency })}</span>
                  <span className="relative block">
                    <span
                      aria-hidden
                      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                    >
                      {data.currency === 'BRL' ? 'R$' : data.currency}
                    </span>
                    <Input
                      required
                      type="number"
                      min="0.01"
                      max={10_000_000}
                      step="0.01"
                      value={limit}
                      className="pl-12 tabular-nums"
                      onChange={(event) => setLimit(event.target.value)}
                    />
                  </span>
                </label>
              )}
              <label className="block space-y-1 text-sm">
                <span>{tPresets(preset.thresholdLabel)}</span>
                <span className="flex items-center gap-3">
                  {kind === 'CATEGORY_BUDGET' && (
                    <input
                      type="range"
                      min={1}
                      max={preset.max}
                      step={1}
                      value={threshold}
                      onChange={(event) => setThreshold(event.target.value)}
                      className="w-full accent-orange-500"
                      aria-label={tPresets(preset.thresholdLabel)}
                    />
                  )}
                  <Input
                    required
                    type="number"
                    min={1}
                    max={preset.max}
                    step={1}
                    value={threshold}
                    className="w-24 shrink-0 tabular-nums"
                    onChange={(event) => setThreshold(event.target.value)}
                  />
                </span>
              </label>
            </div>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
          </div>
          <DialogFooter className="shrink-0 gap-2 border-t bg-card px-5 py-4 sm:px-7">
            <Button
              variant="outline"
              type="button"
              disabled={save.isPending}
              onClick={onClose}
            >
              {t('cancel')}
            </Button>
            <Button
              type="submit"
              disabled={save.isPending}
              className="bg-orange-600 text-white hover:bg-orange-700"
            >
              {save.isPending ? t('saving') : t('save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
