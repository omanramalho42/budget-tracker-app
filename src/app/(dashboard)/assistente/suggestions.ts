import { ChartPie, PiggyBank, Scissors, TrendingUp } from 'lucide-react'

export const SUGGESTIONS = [
  {
    text: 'suggestionSave',
    icon: Scissors,
    color: 'bg-violet-500/15 text-violet-600 dark:text-violet-300',
  },
  {
    text: 'suggestionBudget',
    icon: ChartPie,
    color: 'bg-blue-500/15 text-blue-600 dark:text-blue-300',
  },
  {
    text: 'suggestionGoals',
    icon: PiggyBank,
    color: 'bg-orange-500/15 text-orange-600 dark:text-orange-300',
  },
  {
    text: 'suggestionInvest',
    icon: TrendingUp,
    color: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300',
  },
] as const
