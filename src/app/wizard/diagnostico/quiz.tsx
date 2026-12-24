'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { CreateSavingsGoal } from '@/app/(dashboard)/_actions/savings'
import { runDiagnosis, type DiagnosisAnswers } from '../_actions/diagnosis'
import { playUiSound } from '@/lib/ui-sounds'

const initialAnswers: DiagnosisAnswers = {
  income: 'regular', monthlyIncome: null, fixedExpenses: '', monthlyExpenses: null,
  cardUse: 'unsure', debts: 'unsure', priority: 'organize', goal: '', goalAmount: null,
}

export default function DiagnosisQuiz({ initialCredits, initialSummary, previousAnswers }: { initialCredits: number; initialSummary?: string; previousAnswers?: DiagnosisAnswers }) {
  const [answers, setAnswers] = useState(previousAnswers ?? initialAnswers)
  const [credits, setCredits] = useState(initialCredits)
  const [summary, setSummary] = useState(initialSummary)
  const [busy, setBusy] = useState(false)
  const [goalCreated, setGoalCreated] = useState(false)

  function set<K extends keyof DiagnosisAnswers>(key: K, value: DiagnosisAnswers[K]) {
    setAnswers((previous) => ({ ...previous, [key]: value }))
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    try {
      const result = await runDiagnosis(answers)
      setSummary(result.summary)
      playUiSound('ai-reply')
      setCredits(result.remaining)
      setGoalCreated(false)
      toast.success('Diagnóstico concluído.')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível analisar as respostas.')
    } finally {
      setBusy(false)
    }
  }

  async function createGoal() {
    if (!answers.goal.trim() || !answers.goalAmount) return
    setBusy(true)
    try {
      await CreateSavingsGoal({ name: answers.goal.trim(), targetAmount: answers.goalAmount, icon: '🎯', color: '#8b5cf6' })
      setGoalCreated(true)
      toast.success('Objetivo criado no Cofrinho.')
    } catch {
      toast.error('Não foi possível criar o objetivo.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main data-tour="page" className="mx-auto max-w-2xl space-y-6 px-4 py-8 sm:px-6">
      <header className="space-y-2">
        <Link href="/wizard" className="text-sm text-primary underline">Voltar ao início</Link>
        <h1 className="text-3xl font-bold">Diagnóstico financeiro</h1>
        <p className="text-muted-foreground">Responda para receber um ponto de partida para seu orçamento e seus objetivos.</p>
        <p className="text-sm font-semibold">{credits} de 3 diagnósticos disponíveis</p>
      </header>
      <form onSubmit={submit} className="space-y-5 rounded-2xl border bg-card p-4 sm:p-6">
        <fieldset className="space-y-2">
          <legend className="font-medium">Você possui alguma fonte de renda?</legend>
          {([['regular', 'Sim, renda regular'], ['variable', 'Sim, renda variável'], ['none', 'Ainda não']] as const).map(([value, label]) => (
            <label key={value} className="flex min-h-11 items-center gap-2"><input type="radio" name="income" checked={answers.income === value} onChange={() => set('income', value)} />{label}</label>
          ))}
        </fieldset>
        <label className="grid gap-2"><Label htmlFor="monthly-income">Quanto entra por mês, aproximadamente? (opcional)</Label><Input id="monthly-income" type="number" min="0" step="0.01" value={answers.monthlyIncome ?? ''} onChange={(e) => set('monthlyIncome', e.target.value ? Number(e.target.value) : null)} /></label>
        <label className="grid gap-2"><Label htmlFor="fixed-expenses">Quais são suas despesas fixas?</Label><Textarea id="fixed-expenses" required maxLength={1000} placeholder="Ex.: aluguel, contas, transporte" value={answers.fixedExpenses} onChange={(e) => set('fixedExpenses', e.target.value)} /></label>
        <label className="grid gap-2"><Label htmlFor="monthly-expenses">Quanto elas somam por mês, aproximadamente? (opcional)</Label><Input id="monthly-expenses" type="number" min="0" step="0.01" value={answers.monthlyExpenses ?? ''} onChange={(e) => set('monthlyExpenses', e.target.value ? Number(e.target.value) : null)} /></label>
        <fieldset className="space-y-2"><legend className="font-medium">Pagou algo no cartão nos últimos meses?</legend>{([['yes', 'Sim'], ['no', 'Não'], ['unsure', 'Não sei']] as const).map(([value, label]) => <label key={value} className="flex min-h-11 items-center gap-2"><input type="radio" name="cardUse" checked={answers.cardUse === value} onChange={() => set('cardUse', value)} />{label}</label>)}</fieldset>
        <fieldset className="space-y-2"><legend className="font-medium">Você tem dívidas em aberto?</legend>{([['yes', 'Sim'], ['no', 'Não'], ['unsure', 'Prefiro não informar']] as const).map(([value, label]) => <label key={value} className="flex min-h-11 items-center gap-2"><input type="radio" name="debts" checked={answers.debts === value} onChange={() => set('debts', value)} />{label}</label>)}</fieldset>
        <label className="grid gap-2"><Label htmlFor="priority">O que deseja priorizar?</Label><select id="priority" className="min-h-11 rounded-xl border bg-background px-3" value={answers.priority} onChange={(e) => set('priority', e.target.value as DiagnosisAnswers['priority'])}><option value="organize">Organizar gastos</option><option value="reserve">Criar reserva</option><option value="debt">Quitar dívidas</option><option value="goal">Alcançar um objetivo</option></select></label>
        <label className="grid gap-2"><Label htmlFor="goal">Qual objetivo financeiro você gostaria de criar? (opcional)</Label><Input id="goal" maxLength={300} placeholder="Ex.: viagem ou reserva" value={answers.goal} onChange={(e) => set('goal', e.target.value)} /></label>
        <label className="grid gap-2"><Label htmlFor="goal-amount">Valor da meta (opcional)</Label><Input id="goal-amount" type="number" min="0.01" step="0.01" value={answers.goalAmount ?? ''} onChange={(e) => set('goalAmount', e.target.value ? Number(e.target.value) : null)} /></label>
        <Button type="submit" disabled={busy || credits === 0} className="w-full">{busy ? 'Analisando…' : 'Gerar diagnóstico · 1 crédito'}</Button>
      </form>
      {summary && <section aria-live="polite" className="space-y-4 rounded-2xl border bg-card p-5"><h2 className="text-xl font-semibold">Seu diagnóstico</h2><p className="whitespace-pre-wrap leading-relaxed">{summary}</p>{answers.goal.trim() && answers.goalAmount && !goalCreated && <Button type="button" onClick={createGoal} disabled={busy}>Criar objetivo no Cofrinho</Button>}{goalCreated && <p role="status">Objetivo criado no Cofrinho.</p>}</section>}
    </main>
  )
}
