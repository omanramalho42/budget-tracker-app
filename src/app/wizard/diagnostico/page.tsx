import { currentUser } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import DiagnosisQuiz from './quiz'
import type { DiagnosisAnswers } from '../_actions/diagnosis'

export default async function DiagnosisPage() {
  const user = await currentUser()
  if (!user) redirect('/sign-in?redirect_url=/wizard/diagnostico')
  const profile = await prisma.user.findUnique({
    where: { clerkUserId: user.id },
    select: { id: true, settings: { select: { diagnosisCredits: true } } },
  })
  if (!profile?.settings) redirect('/wizard')
  const latest = await prisma.financialDiagnosis.findFirst({
    where: { userId: profile.id },
    orderBy: { createdAt: 'desc' },
    select: { summary: true, answers: true },
  })
  return <DiagnosisQuiz initialCredits={profile.settings.diagnosisCredits} initialSummary={latest?.summary} previousAnswers={latest?.answers as DiagnosisAnswers | undefined} />
}
