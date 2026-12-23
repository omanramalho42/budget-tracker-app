'use client'

import { useLocale, useTranslations } from 'next-intl'
import React, { useEffect, useMemo, useRef, useState } from 'react'

import Link from 'next/link'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Textarea } from '@/components/ui/textarea'
import SkeletonWrapper from '@/components/skeleton-wrapper'

import { GetFormatterForCurrency } from '@/lib/helpers'
import { cn } from '@/lib/utils'
import type { SpendingTip } from '@/lib/expense-analysis'

import { AskSavingsAssistant, GetSpendingAnalysis } from '../_actions/assistant'

import {
  Bot,
  Loader2,
  PiggyBank,
  RefreshCw,
  Send,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import { PageContainer, PageHeader } from '@/components/page-layout'
import CustomAssistants from './custom-assistants'
import { ASSISTANT_PRESETS, type AssistantInput } from '@/lib/financial-assistant-rules'

type ChatMessage = { role: 'user' | 'assistant'; content: string }
type ChatAssistant = { id: string; name: string; kind: AssistantInput['kind'] }

const SUGGESTIONS = [
  'whereCanISaveThisMonth' as const,
  'buildMeAMonthlyBudget' as const,
  'howMuchShouldIPutIn' as const,
  'whichFixedExpensesCanICut' as const,
]

const SEVERITY = {
  high: { label: 'priority' as const, className: 'bg-rose-500/15 text-rose-500' },
  medium: { label: 'warning' as const, className: 'bg-amber-500/15 text-amber-500' },
  low: { label: 'tip' as const, className: 'bg-emerald-500/15 text-emerald-500' },
} satisfies Record<
  SpendingTip['severity'],
  { label: string; className: string }
>

function monthLabel(key: string, locale: string) {
  const [year, month] = key.split('-').map(Number)
  const name = new Date(year, month - 1)
    .toLocaleDateString(locale, { month: 'short' })
    .replace('.', '')
  return `${name}/${String(year).slice(2)}`
}

export default function AssistantPage() {
  const t = useTranslations('AssistantPage')
  const tPresets = useTranslations('AssistantPresets')
  const locale = useLocale()
  const [chat, setChat] = useState<ChatAssistant>()
  const chatRef = useRef<HTMLDivElement>(null)
  const queryClient = useQueryClient()
  const analysisQuery = useQuery({
    queryKey: ['assistant', 'analysis'],
    queryFn: () => GetSpendingAnalysis(),
  })
  const analysis = analysisQuery.data

  const formatter = useMemo(
    () => GetFormatterForCurrency(analysis?.currency || 'BRL'),
    [analysis?.currency],
  )

  return (
    <PageContainer>
      <PageHeader
        icon={<Bot className="h-7 w-7 text-violet-500" />}
        title={t('financialAssistants')}
        description={t('trackBudgetsReviewYourSpendingAnd')}
        actions={
          <Button
            variant="outline"
            className="gap-2"
            onClick={() => queryClient.invalidateQueries({ queryKey: ['assistant'] })}
            disabled={analysisQuery.isFetching}
          >
            <RefreshCw
              className={cn(
                'h-4 w-4',
                analysisQuery.isFetching && 'animate-spin',
              )}
            />
            {t('analyzeAgain')}
          </Button>
        }
      />

      <div className="flex flex-col gap-4">
        <CustomAssistants
          activeChat={chat?.id}
          onChat={(assistant) => {
            setChat(assistant)
            if (assistant) chatRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' })
          }}
        />
        {analysisQuery.isError && (
          <Card className="border-rose-500/50">
            <CardContent className="p-4 text-sm">
              {t('couldntAnalyzeYourExpensesRightNow')}
            </CardContent>
          </Card>
        )}

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <SkeletonWrapper isLoading={analysisQuery.isLoading}>
            <SummaryCard
              title={t('depositsPerMonth')}
              value={formatter.format(analysis?.avgIncome ?? 0)}
              hint={t('averageOfMonths', { monthsAnalyzed: analysis?.monthsAnalyzed ?? 0 })}
              icon={
                <TrendingUp className="h-10 w-10 rounded-lg bg-emerald-400/10 p-2 text-emerald-500" />
              }
            />
          </SkeletonWrapper>
          <SkeletonWrapper isLoading={analysisQuery.isLoading}>
            <SummaryCard
              title={t('withdrawalsPerMonth')}
              value={formatter.format(analysis?.avgExpense ?? 0)}
              hint={t('averageOfTheSameMonths')}
              icon={
                <TrendingDown className="h-10 w-10 rounded-lg bg-rose-400/10 p-2 text-rose-500" />
              }
            />
          </SkeletonWrapper>
          <SkeletonWrapper isLoading={analysisQuery.isLoading}>
            <SummaryCard
              title={t('leftOverPerMonth')}
              value={formatter.format(analysis?.avgSurplus ?? 0)}
              hint={
                analysis?.savingsRate != null
                  ? t('shareOfIncome', { savingsRate: Math.round(analysis.savingsRate) })
                  : t('addYourDeposits')
              }
              valueClassName={
                (analysis?.avgSurplus ?? 0) < 0 ? 'text-rose-500' : undefined
              }
              icon={
                <Wallet className="h-10 w-10 rounded-lg bg-violet-400/10 p-2 text-violet-500" />
              }
            />
          </SkeletonWrapper>
          <SkeletonWrapper isLoading={analysisQuery.isLoading}>
            <SummaryCard
              title={t('possibleSavings')}
              value={analysis?.hasSavingsHistory ? formatter.format(analysis.potentialMonthlySaving) : '—'}
              hint={analysis?.hasSavingsHistory ? t('perMonthFollowingTheTipsBelow') : t('waitingForExpenseHistory')}
              valueClassName="text-emerald-500"
              icon={
                <PiggyBank className="h-10 w-10 rounded-lg bg-pink-400/10 p-2 text-pink-500" />
              }
            />
          </SkeletonWrapper>
        </div>

        <div className="grid gap-4 lg:grid-cols-5">
          <Card className="lg:col-span-3">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-amber-500" />
                {t('suggestionsToSave')}
              </CardTitle>
              <CardDescription>
                {t('calculatedFromYourActiveTransactions')}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {analysisQuery.isLoading && (
                <div className="flex h-32 items-center justify-center">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              )}
              {analysis && !analysis.hasSavingsHistory && (
                <div className="space-y-2 rounded-lg border bg-muted/40 p-4 text-sm">
                  <p className="font-semibold">{t('yourHistoryIsStillShort')}</p>
                  <p className="text-muted-foreground">{tPresets('historyRequirement')}</p>
                  <p>{t('closedHistory', { closedExpenseCount: analysis.closedExpenseCount, closedExpenseMonths: analysis.closedExpenseMonths })}</p>
                  <Button variant="outline" size="sm" asChild>
                    <Link href="/transactions">{t('openTransactions')}</Link>
                  </Button>
                </div>
              )}
              {analysis?.tips.map((tip) => (
                <TipCard key={tip.id} tip={tip} formatter={formatter} />
              ))}
            </CardContent>
          </Card>

          <div ref={chatRef} className="flex scroll-mt-20 flex-col lg:col-span-2">
            <AssistantChat key={chat?.id || 'general'} profile={chat} onGeneral={() => setChat(undefined)} className="flex-1" />
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>{t('whereYourMoneyGoes')}</CardTitle>
              <CardDescription>
                {t('monthlyAveragePerCategoryAndLast')}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {analysis && analysis.categories.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  {t('noWithdrawalsRecordedInRecentMonths')}
                </p>
              )}
              {analysis?.categories.slice(0, 10).map((category) => (
                <div key={category.name} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="flex min-w-0 items-center gap-2">
                      <span>{category.icon}</span>
                      <span className="truncate">{category.name}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      {category.change !== null &&
                        Math.abs(category.change) >= 5 && (
                          <span
                            className={cn(
                              'text-xs',
                              category.change > 0
                                ? 'text-rose-500'
                                : 'text-emerald-500',
                            )}
                          >
                            {category.change > 0 ? '▲' : '▼'}{' '}
                            {Math.abs(Math.round(category.change))}%
                          </span>
                        )}
                      <span className="font-medium">
                        {formatter.format(category.monthlyAverage)}
                      </span>
                    </span>
                  </div>
                  <Progress
                    value={Math.min(100, category.share)}
                    indicator="bg-rose-500"
                    className="h-1.5 bg-rose-500/15"
                  />
                </div>
              ))}
            </CardContent>
          </Card>

          <div className="flex flex-col gap-4">
            <Card>
              <CardHeader>
                <CardTitle>{t('recentMonths')}</CardTitle>
                <CardDescription>{t('depositsAndWithdrawalsPerMonth')}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {analysis?.months.map((month) => {
                  const max = Math.max(
                    1,
                    ...analysis.months.map((m) =>
                      Math.max(m.income, m.expense),
                    ),
                  )
                  return (
                    <div
                      key={month.month}
                      className="grid grid-cols-[56px_1fr] items-center gap-2 text-xs"
                    >
                      <span className="text-muted-foreground">
                        {monthLabel(month.month, locale)}
                        {month.isCurrent && '*'}
                      </span>
                      <div className="space-y-1">
                        <Bar
                          value={month.income}
                          max={max}
                          className="bg-emerald-500"
                          label={formatter.format(month.income)}
                        />
                        <Bar
                          value={month.expense}
                          max={max}
                          className="bg-rose-500"
                          label={formatter.format(month.expense)}
                        />
                      </div>
                    </div>
                  )
                })}
                <p className="pt-1 text-xs text-muted-foreground">
                  {t('currentMonthToDate')}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>{t('repeatingExpenses')}</CardTitle>
                <CardDescription>
                  {t('subscriptionsAndFixedBillsFoundIn')}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                {analysis && analysis.recurring.length === 0 && (
                  <p className="text-muted-foreground">
                    {t('noRecurringExpensesFound')}
                  </p>
                )}
                {analysis?.recurring.map((item) => (
                  <div
                    key={item.description}
                    className="flex items-center justify-between gap-2"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span>{item.icon}</span>
                      <span className="truncate">{item.description}</span>
                    </span>
                    <span className="shrink-0 font-medium">
                      {t('perMonth', { monthlyAmount: formatter.format(item.monthlyAmount) })}
                    </span>
                  </div>
                ))}
                {analysis && analysis.recurring.length > 0 && (
                  <div className="flex items-center justify-between border-t pt-2 font-semibold">
                    <span>{t('total')}</span>
                    <span>{t('totalPerMonth', { recurringTotal: formatter.format(analysis.recurringTotal) })}</span>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </PageContainer>
  )
}

function SummaryCard({
  title,
  value,
  hint,
  icon,
  valueClassName,
}: {
  title: string
  value: string
  hint: string
  icon: React.ReactNode
  valueClassName?: string
}) {
  return (
    <Card className="flex h-24 w-full items-center gap-3 p-4">
      {icon}
      <div className="min-w-0">
        <p className="text-sm text-muted-foreground">{title}</p>
        <p
          className={cn(
            'truncate text-xl font-bold sm:text-2xl',
            valueClassName,
          )}
        >
          {value}
        </p>
        <p className="truncate text-xs text-muted-foreground">{hint}</p>
      </div>
    </Card>
  )
}

function Bar({
  value,
  max,
  className,
  label,
}: {
  value: number
  max: number
  className: string
  label: string
}) {
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
        <div
          className={cn('h-full rounded-full', className)}
          style={{ width: `${(value / max) * 100}%` }}
        />
      </div>
      <span className="w-24 shrink-0 text-right">{label}</span>
    </div>
  )
}

function TipCard({
  tip,
  formatter,
}: {
  tip: SpendingTip
  formatter: Intl.NumberFormat
}) {
  const t = useTranslations('AssistantPage')
  const severity = SEVERITY[tip.severity]
  return (
    <div className="flex gap-3 rounded-lg border p-3">
      <span className="text-2xl" role="img" aria-hidden>
        {tip.icon}
      </span>
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-semibold">{tip.title}</p>
          <Badge
            variant="outline"
            className={cn('border-0', severity.className)}
          >
            {t(severity.label)}
          </Badge>
        </div>
        <p className="text-sm text-muted-foreground">{tip.description}</p>
        {tip.monthlySaving !== null && tip.monthlySaving > 0 && (
          <p className="text-sm font-medium text-emerald-500">
            {t('estimatedSavings', { monthlySaving: formatter.format(tip.monthlySaving) })}
          </p>
        )}
        {tip.id.startsWith('goals') && (
          <Link
            href="/cofrinho"
            className="text-sm font-medium text-violet-500 hover:underline"
          >
            {t('openSavingsGoals')}
          </Link>
        )}
      </div>
    </div>
  )
}

function AssistantChat({ className, profile, onGeneral }: {
  className?: string
  profile?: ChatAssistant
  onGeneral: () => void
}) {
  const t = useTranslations('AssistantPage')
  const tPresets = useTranslations('AssistantPresets')
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [question, setQuestion] = useState('')
  const endRef = useRef<HTMLDivElement>(null)

  const ask = useMutation({
    mutationFn: (text: string) =>
      AskSavingsAssistant({ question: text, history: messages.slice(-10), assistantId: profile?.id }),
    onSuccess: ({ answer }) => {
      setMessages((prev) => [...prev, { role: 'assistant', content: answer }])
    },
    onError: () => {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content:
            t('iCouldntAnswerRightNowCheck'),
        },
      ])
    },
  })

  useEffect(() => {
    if (messages.length) endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [messages, ask.isPending])

  const send = (text: string) => {
    const value = text.trim()
    if (!value || ask.isPending) return
    setMessages((prev) => [...prev, { role: 'user', content: value }])
    setQuestion('')
    ask.mutate(value)
  }

  return (
    <Card className={cn('flex flex-col', className)}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Bot className="h-5 w-5 text-violet-500" />
          {profile ? t('chatWith', { name: profile.name }) : t('chatWithTheAssistant')}
        </CardTitle>
        <CardDescription>
          {profile ? tPresets(ASSISTANT_PRESETS[profile.kind].label) : t('askAboutYourSpendingAndGoals')}
        </CardDescription>
        {profile && (
          <Button type="button" variant="ghost" size="sm" className="self-start" onClick={onGeneral}>
            {t('backToTheGeneralChat')}
          </Button>
        )}
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-3">
        <div className="max-h-[420px] min-h-[200px] flex-1 space-y-3 overflow-y-auto rounded-lg border bg-muted/30 p-3 text-sm">
          {messages.length === 0 && (
            <div className="space-y-2">
              <p className="text-muted-foreground">
                {profile ? t('chatAboutWhatYouChoseTo') : t('askWhereToStartOrganizingYour')}
              </p>
              <div className="flex flex-wrap gap-2">
                {(profile
                  ? [tPresets(ASSISTANT_PRESETS[profile.kind].question)]
                  : SUGGESTIONS.map((suggestion) => t(suggestion))
                ).map((s) => (
                  <Button
                    key={s}
                    size="sm"
                    variant="secondary"
                    className="h-auto whitespace-normal py-1.5 text-left text-xs"
                    onClick={() => send(s)}
                  >
                    {s}
                  </Button>
                ))}
              </div>
            </div>
          )}
          {messages.map((m, i) => (
            <div
              key={i}
              className={cn(
                'w-fit max-w-[90%] whitespace-pre-wrap rounded-lg px-3 py-2',
                m.role === 'user'
                  ? 'ml-auto bg-violet-600 text-white'
                  : 'bg-background shadow-sm',
              )}
            >
              {m.content}
            </div>
          ))}
          {ask.isPending && (
            <div className="flex w-fit items-center gap-2 rounded-lg bg-background px-3 py-2 text-muted-foreground shadow-sm">
              <Loader2 className="h-4 w-4 animate-spin" />
              {t('analyzing')}
            </div>
          )}
          <div ref={endRef} />
        </div>
        <form
          className="flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            send(question)
          }}
        >
          <Textarea
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={t('eGHowCanISpend')}
            rows={2}
            maxLength={1000}
            className="resize-none"
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                send(question)
              }
            }}
          />
          <Button
            type="submit"
            size="icon"
            disabled={!question.trim() || ask.isPending}
            aria-label={t('sendQuestion')}
          >
            <Send className="h-4 w-4" />
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
