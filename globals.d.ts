type WelcomeEmailData = {
  email: string
  name: string
  intro: string
}

// globals.d.ts
declare module '*.css'

type RawNewsArticle = {
  id: number
  headline?: string
  summary?: string
  source?: string
  url?: string
  datetime?: number
  image?: string
  category?: string
  related?: string
}

type MarketNewsArticle = {
  id: number
  headline: string
  summary: string
  source: string
  url: string
  datetime: number
  category: string
  related: string
  image?: string
}

type UserForNewsEmail = {
  id: string
  email: string
  firstName: string
  newsEnabledAt: string
  name?: string | null
  country?: string | null
  investmentGoals?: string | null
  riskTolerance?: string | null
}
