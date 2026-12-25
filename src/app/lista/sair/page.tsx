import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'

import { leaveList } from '@/lib/leads'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('LeaveList')
  return { title: t('title'), robots: { index: false } }
}

/** Sai só ao tocar no botão: leitores de email abrem os links sozinhos. */
export default async function LeaveListPage({
  searchParams,
}: {
  searchParams: { c?: string; pronto?: string }
}) {
  const t = await getTranslations('LeaveList')
  const done = searchParams.pronto !== undefined

  async function leave(form: FormData) {
    'use server'
    await leaveList(String(form.get('c') ?? ''))
    redirect('/lista/sair?pronto')
  }

  return (
    <main className="dark grid min-h-dvh place-items-center bg-[#1a0b47] px-5 py-16 font-[family-name:var(--font-geist-sans)] text-white">
      <div className="w-full max-w-md">
        <h1 className="text-balance text-4xl font-black leading-[1.05] tracking-tight">
          {t(done ? 'doneTitle' : 'title')}
        </h1>
        <p className="mt-4 text-lg text-violet-100">
          {t(done ? 'doneText' : 'text')}
        </p>
        {!done && (
          <form action={leave}>
            <input type="hidden" name="c" value={searchParams.c ?? ''} />
            <button className="mt-8 min-h-14 w-full rounded-2xl bg-white px-7 text-lg font-bold text-[#1a0b47] transition-colors hover:bg-violet-100 focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-[#ff8a2b]">
              {t('confirm')}
            </button>
          </form>
        )}
        <Link
          href="/"
          className="mt-4 inline-flex min-h-11 items-center font-bold underline underline-offset-4"
        >
          {t('back')}
        </Link>
      </div>
    </main>
  )
}
