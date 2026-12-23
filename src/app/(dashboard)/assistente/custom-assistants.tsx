'use client'

import { useState, type FormEvent } from 'react'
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
import type { getCustomAssistants } from '@/lib/financial-assistants'

const queryKey = ['assistant', 'custom'] as const
type Portfolio = Awaited<ReturnType<typeof getCustomAssistants>>
type Assistant = Portfolio['assistants'][number]

function useCustomAssistants() {
  return useQuery({
    queryKey,
    queryFn: async ({ signal }): Promise<Portfolio> => {
      const deadline = AbortSignal.timeout(15_000)
      try {
        const response = await fetch('/api/assistants', {
          cache: 'no-store',
          signal: AbortSignal.any([signal, deadline]),
        })
        if (response.redirected) throw new Error('Faça login novamente.')
        if (!response.ok) {
          const body = await response.json().catch(() => null)
          throw new Error(
            body?.error || 'Não foi possível carregar os assistentes.',
          )
        }
        return await response.json()
      } catch (error) {
        if (deadline.aborted)
          throw new Error(
            'A consulta aos assistentes demorou demais. Tente novamente.',
          )
        if (error instanceof TypeError)
          throw new Error('Verifique a conexão e tente novamente.')
        throw error
      }
    },
    retry: false,
    networkMode: 'always',
    refetchInterval: 60_000,
  })
}

export function AssistantAlerts() {
  const { data } = useCustomAssistants()
  const alerts =
    data?.assistants.filter(({ status }) => status.level !== 'normal') ?? []
  if (!alerts.length) return null
  return (
    <Card className="rounded-2xl border-amber-500/40 bg-amber-50 dark:bg-amber-950/25">
      <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4 sm:px-5">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-amber-100 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300">
            <Bell aria-hidden="true" className="size-5" />
          </span>
          <div>
            <h2 className="font-semibold">Alertas dos seus assistentes</h2>
            <p className="text-sm text-muted-foreground">
              {alerts.find((assistant) => assistant.status.level === 'high')
                ?.status.message ?? alerts[0].status.message}
            </p>
          </div>
        </div>
        <Button asChild variant="outline" className="min-h-11 rounded-xl">
          <Link href="/assistente#meus-assistentes">
            Ver alertas ({alerts.length})
          </Link>
        </Button>
      </CardContent>
    </Card>
  )
}

export default function CustomAssistants({
  activeChat,
  onChat,
}: {
  activeChat?: string
  onChat: (assistant?: Pick<Assistant, 'id' | 'name' | 'kind'>) => void
}) {
  const { data, isLoading, isError, error, isFetching, refetch } =
    useCustomAssistants()
  const client = useQueryClient()
  const [editor, setEditor] = useState<Assistant | 'new' | null>(null)
  const [removal, setRemoval] = useState<Assistant | null>(null)
  const toggle = useMutation({
    mutationFn: (assistant: Assistant) =>
      SetCustomAssistantEnabled(assistant.id, !assistant.enabled),
    onSuccess: () => client.invalidateQueries({ queryKey }),
    onError: () => toast.error('Não foi possível atualizar o assistente.'),
  })
  const remove = useMutation({
    mutationFn: (id: string) => DeleteCustomAssistant(id),
    onSuccess: async (_, id) => {
      setRemoval(null)
      if (id === activeChat) onChat()
      await client.invalidateQueries({ queryKey })
      toast.success('Assistente excluído.')
    },
    onError: () => toast.error('Não foi possível excluir o assistente.'),
  })

  return (
    <Card id="meus-assistentes" className="scroll-mt-20">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
        <div className="space-y-1">
          <CardTitle>Meus assistentes</CardTitle>
          <CardDescription>
            Configure lembretes de orçamento, aumentos de gastos e próximas
            contas.
          </CardDescription>
        </div>
        <Button type="button" disabled={!data} onClick={() => setEditor('new')}>
          <Plus className="mr-2 h-4 w-4" /> Criar assistente
        </Button>
      </CardHeader>
      <CardContent>
        {isLoading && (
          <p className="text-sm text-muted-foreground">
            Carregando assistentes…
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
              {isFetching ? 'Consultando…' : 'Tentar carregar novamente'}
            </Button>
          </div>
        )}
        {data?.assistants.length === 0 && (
          <p className="text-sm text-muted-foreground">
            Você pode criar, por exemplo, um alerta ao gastar 80% do orçamento
            de supermercado.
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
                    {ASSISTANT_PRESETS[assistant.kind].label}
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
                    ? 'Pausado'
                    : assistant.status.level === 'warning'
                      ? 'Atenção'
                      : assistant.status.level === 'high'
                        ? 'No limite'
                        : 'Ativo'}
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
                  aria-label="Orçamento utilizado"
                  value={Math.min(100, Math.max(0, assistant.status.percent))}
                />
              )}
              <div className="mt-auto flex flex-wrap gap-1">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => onChat(assistant)}
                >
                  <Bot className="mr-1 h-4 w-4" /> Conversar
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setEditor(assistant)}
                >
                  Editar
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={toggle.isPending}
                  onClick={() => toggle.mutate(assistant)}
                >
                  {assistant.enabled ? 'Pausar' : 'Ativar'}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setRemoval(assistant)}
                >
                  Excluir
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
            <AlertDialogTitle>Excluir {removal?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta configuração de alerta será removida.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={remove.isPending}>
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={remove.isPending}
              onClick={(event) => {
                event.preventDefault()
                if (removal) remove.mutate(removal.id)
              }}
            >
              {remove.isPending ? 'Excluindo…' : 'Excluir'}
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
  const client = useQueryClient()
  const [kind, setKind] = useState(assistant?.kind ?? 'CATEGORY_BUDGET')
  const [name, setName] = useState(
    assistant?.name ?? ASSISTANT_PRESETS[kind].name,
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
      toast.success('Assistente salvo.')
      onClose()
    },
    onError: () =>
      setError(
        'Não foi possível salvar. Confira a configuração e tente novamente.',
      ),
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
      setError(result.error.issues[0]?.message || 'Confira os campos.')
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
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {assistant ? 'Editar assistente' : 'Criar assistente'}
          </DialogTitle>
          <DialogDescription>
            Os avisos aparecem no painel e na página do assistente.
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-3" onSubmit={submit}>
          <label className="block space-y-1 text-sm">
            <span>O que acompanhar</span>
            <select
              className="h-10 w-full rounded-md border bg-background px-3"
              value={kind}
              onChange={(event) => {
                const next = event.target.value as AssistantInput['kind']
                if (name === preset.name) setName(ASSISTANT_PRESETS[next].name)
                setKind(next)
                setThreshold(String(ASSISTANT_PRESETS[next].threshold))
              }}
            >
              {ASSISTANT_KINDS.map((value) => (
                <option key={value} value={value}>
                  {ASSISTANT_PRESETS[value].label}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1 text-sm">
            <span>Nome</span>
            <Input
              required
              maxLength={80}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          {requiresCategory && (
            <label className="block space-y-1 text-sm">
              <span>Categoria de despesa</span>
              <select
                required
                className="h-10 w-full rounded-md border bg-background px-3"
                value={categoryId}
                onChange={(event) => setCategoryId(event.target.value)}
              >
                <option value="">Selecione uma categoria</option>
                {data.categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.icon} {category.name}
                  </option>
                ))}
              </select>
              {data.categories.length === 0 && (
                <Link
                  href="/manage"
                  className="block text-sm text-primary underline"
                >
                  Criar uma categoria em Gerenciar
                </Link>
              )}
            </label>
          )}
          {kind === 'CATEGORY_BUDGET' && (
            <label className="block space-y-1 text-sm">
              <span>Limite mensal ({data.currency})</span>
              <Input
                required
                type="number"
                min="0.01"
                max={10_000_000}
                step="0.01"
                value={limit}
                onChange={(event) => setLimit(event.target.value)}
              />
            </label>
          )}
          <label className="block space-y-1 text-sm">
            <span>{preset.thresholdLabel}</span>
            <Input
              required
              type="number"
              min={1}
              max={preset.max}
              step={1}
              value={threshold}
              onChange={(event) => setThreshold(event.target.value)}
            />
          </label>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              type="button"
              disabled={save.isPending}
              onClick={onClose}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? 'Salvando…' : 'Salvar'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
