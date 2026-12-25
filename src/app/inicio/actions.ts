'use server'

import { randomUUID } from 'node:crypto'
import { cookies, headers } from 'next/headers'
import { z } from 'zod'

import { getRegion } from '@/i18n/region'
import { answersSchema, type Answers } from '@/lib/diagnosis'
import { saveDiagnosisLead } from '@/lib/diagnosis-leads'
import { parsePhone } from '@/lib/lead-gifts'
import { joinList } from '@/lib/leads'
import { getNotificationUserId } from '@/lib/notifications'
import { analyzeQuiz } from '@/lib/quiz-analysis'
import { beginQuizOffer } from '@/lib/quiz-offer'

export type JoinState = {
  status: 'idle' | 'joined'
  error?: 'email' | 'phone' | 'consent' | 'tooMany' | 'failed'
}

const visitorIp = () =>
  headers().get('x-forwarded-for')?.split(',')[0].trim() ?? ''

const email = z.string().trim().toLowerCase().email().max(254)

export async function joinEbookList(
  _previous: JoinState,
  form: FormData,
): Promise<JoinState> {
  const refuse = (error: JoinState['error']): JoinState => ({
    status: 'idle',
    error,
  })
  // campo escondido que só robôs preenchem
  if (form.get('website')) return { status: 'joined' }
  const address = email.safeParse(form.get('email'))
  if (!address.success) return refuse('email')
  const region = await getRegion()
  const phone = parsePhone(String(form.get('phone') ?? ''), region.country)
  if (!phone) return refuse('phone')
  if (!form.get('consent')) return refuse('consent')
  try {
    const ip = visitorIp()
    const joined = await joinList({ email: address.data, phone, ip }, region)
    return joined ? { status: 'joined' } : refuse('tooMany')
  } catch (error) {
    console.error('Falha ao entrar na lista do ebook', error)
    return refuse('failed')
  }
}

/** Quem termina o quiz ganha a oferta. Devolve quando ela acaba. */
export async function startQuizOffer(): Promise<number | null> {
  try {
    return await beginQuizOffer(await getNotificationUserId())
  } catch (error) {
    console.error('Falha ao começar a oferta do quiz', error)
    return null
  }
}

export type QuizLeadState = {
  status: 'idle' | 'saved'
  error?: 'email' | 'consent' | 'tooMany' | 'failed'
}

/** Email deixado ao terminar o quiz, para a cópia do resultado e as ofertas. */
export async function saveQuizLead(
  form: Answers,
  _previous: QuizLeadState,
  fields: FormData,
): Promise<QuizLeadState> {
  const refuse = (error: QuizLeadState['error']): QuizLeadState => ({
    status: 'idle',
    error,
  })
  // campo escondido que só robôs preenchem
  if (fields.get('website')) return { status: 'saved' }
  const address = email.safeParse(fields.get('email'))
  if (!address.success) return refuse('email')
  if (!fields.get('consent')) return refuse('consent')
  const answers = answersSchema.safeParse(form)
  if (!answers.success) return refuse('failed')
  try {
    const saved = await saveDiagnosisLead(
      { email: address.data, ip: visitorIp(), answers: answers.data },
      await getRegion(),
    )
    return saved ? { status: 'saved' } : refuse('tooMany')
  } catch (error) {
    console.error('Falha ao guardar o lead do diagnóstico', error)
    return refuse('failed')
  }
}

const VISITOR = 'budget-tracker-quiz'

/** Análise do quiz por IA. Nulo: a página usa o texto pronto do perfil. */
export async function analyzeAnswers(form: Answers): Promise<string | null> {
  const answers = answersSchema.safeParse(form)
  if (!answers.success) return null
  const saved = z.string().uuid().safeParse(cookies().get(VISITOR)?.value)
  const visitor = saved.success ? saved.data : randomUUID()
  cookies().set(VISITOR, visitor, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 30 * 86_400,
  })
  try {
    const { language } = await getRegion()
    return await analyzeQuiz(answers.data, {
      visitor,
      ip: visitorIp(),
      language,
    })
  } catch (error) {
    console.error('Falha na análise do quiz por IA', error)
    return null
  }
}
