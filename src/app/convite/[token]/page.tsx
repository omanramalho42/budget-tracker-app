import type { Metadata } from 'next'
import { auth } from '@clerk/nextjs/server'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getLocale, getTranslations } from 'next-intl/server'

import { SubmitButton } from '@/app/lembrete/submit-button'
import {
  Confetti,
  GoalJoinedScene,
} from '@/components/social/goal-joined-scene'
import { publicUrl } from '@/lib/app-url'
import { getNotificationUserId } from '@/lib/notifications'
import { prisma } from '@/lib/prisma'
import { formatMoney } from '@/lib/reminders'
import {
  acceptInvite,
  closeInvite,
  personFields,
  readInvite,
  SocialError,
  toPerson,
} from '@/lib/social'
import { syncCurrentUser } from '@/lib/sync-user'
import { SOCIAL_ERRORS } from '@/schema/social'

type Props = {
  params: { token: string }
  searchParams: { erro?: string }
}
const ART = {
  friend: 'convidar',
  goal: 'juntos',
  bill: 'dividir',
  items: 'itens',
} as const

async function viewer() {
  const { userId: clerkUserId } = await auth()
  if (!clerkUserId) return null
  // logo depois do cadastro, a conta ainda pode não existir no banco
  return (
    (await getNotificationUserId()) ?? (await syncCurrentUser())?.id ?? null
  )
}

/** Prévia do link no WhatsApp: quem convidou e para quê, sem valores. */
export async function generateMetadata({
  params: { token },
}: Props): Promise<Metadata> {
  const t = await getTranslations('InvitePage')
  const invite = await readInvite(token, null)
  const title = invite
    ? t(`${invite.kind}Title`, {
        name: invite.sender.name,
        goal: invite.goal?.name ?? '',
        count: invite.items?.count ?? 0,
      })
    : t('pageTitle')
  return {
    title,
    description: t('pageDescription'),
    robots: { index: false },
    openGraph: {
      title,
      description: t('pageDescription'),
      images: [
        {
          url: publicUrl(`/monny/convite/${invite?.kind ?? 'friend'}.jpg`),
          width: 640,
          height: 480,
        },
      ],
    },
  }
}

const primary =
  'flex min-h-14 w-full items-center justify-center rounded-2xl bg-white px-7 text-center text-lg font-bold text-[#1a0b47] transition-colors hover:bg-violet-100 focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-[#ff8a2b]'
const secondary =
  'flex min-h-14 w-full items-center justify-center rounded-2xl border-2 border-violet-300/50 px-7 text-center text-lg font-bold text-white transition-colors hover:bg-white/10 focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-[#ff8a2b]'

export default async function InviteLinkPage({
  params: { token },
  searchParams: { erro },
}: Props) {
  const path = `/convite/${encodeURIComponent(token)}`
  const [t, tSocial, locale, viewerId] = await Promise.all([
    getTranslations('InvitePage'),
    getTranslations('Social'),
    getLocale(),
    viewer(),
  ])
  const invite = await readInvite(token, viewerId)
  if (!invite)
    return (
      <Frame art="/monny/conversa/duvida.webp" title={t('closedTitle')}>
        <p>{t('closedText')}</p>
        {viewerId ? (
          <Link href="/" className={primary}>
            {t('openApp')}
          </Link>
        ) : (
          // um convite direto só aparece para a pessoa convidada
          <Link
            href={`/sign-in?redirect_url=${encodeURIComponent(path)}`}
            className={primary}
          >
            {t('signIn')}
          </Link>
        )}
      </Frame>
    )

  const { kind, sender, goal, bill, items, own, joined } = invite
  const names = {
    name: sender.name,
    goal: goal?.name ?? '',
    count: items?.count ?? 0,
  }
  if (joined) {
    const ready =
      viewerId &&
      (await prisma.user.count({
        where: { id: viewerId, settings: {}, bankAccounts: { some: {} } },
      }))
    const me =
      kind === 'goal' && viewerId
        ? await prisma.user.findUnique({
            where: { id: viewerId },
            select: personFields,
          })
        : null
    return (
      <Frame
        art={
          me ? (
            <>
              <Confetti />
              <GoalJoinedScene me person={toPerson(me)} className="mx-auto" />
            </>
          ) : (
            '/monny/conquista.webp'
          )
        }
        title={t(`${kind}Joined`, names)}
      >
        <p>{t(ready ? `${kind}JoinedText` : 'setupText')}</p>
        <Link
          href={!ready ? '/wizard' : kind === 'goal' ? '/cofrinho' : '/amigos'}
          className={primary}
        >
          {t(!ready ? 'setup' : kind === 'goal' ? 'openGoal' : 'openFriends')}
        </Link>
      </Frame>
    )
  }

  async function accept() {
    'use server'
    const userId = await viewer()
    if (!userId) redirect(`/sign-in?redirect_url=${encodeURIComponent(path)}`)
    let error = ''
    try {
      await acceptInvite(userId, token)
    } catch (cause) {
      if (!(cause instanceof SocialError)) console.error(cause)
      error = cause instanceof SocialError ? cause.code : 'failed'
    }
    redirect(error ? `${path}?erro=${error}` : path)
  }
  async function decline() {
    'use server'
    const userId = await viewer()
    if (userId) await closeInvite(userId, token)
    redirect('/')
  }
  const error = SOCIAL_ERRORS.find((code) => code === erro)

  return (
    <Frame
      art={`/monny/passos/${ART[kind]}.webp`}
      title={t(`${kind}Title`, names)}
    >
      {bill && (
        <p className="rounded-2xl bg-white/10 p-5">
          <span className="block text-3xl font-black tabular-nums text-white">
            {formatMoney(bill.cents / 100, bill.currency)}
          </span>
          {t('billPart', {
            title: bill.title,
            date: new Intl.DateTimeFormat(locale, {
              dateStyle: 'long',
              timeZone: 'UTC',
            }).format(new Date(`${bill.date}T00:00:00Z`)),
          })}
        </p>
      )}
      <ol className="space-y-3">
        {([1, 2, 3] as const).map((step) => (
          <li key={step} className="flex gap-3">
            <span
              aria-hidden
              className="grid size-8 shrink-0 place-items-center rounded-full bg-[#ff8a2b] text-base font-black text-[#1a0b47]"
            >
              {step}
            </span>
            <span>{t(`${kind}Step${step}`, names)}</span>
          </li>
        ))}
      </ol>
      {error && (
        <p role="alert" className="font-bold text-[#ffb47d]">
          {tSocial(`errors.${error}`)}
        </p>
      )}
      {own ? (
        <p className="font-bold text-white">{t('ownInvite')}</p>
      ) : viewerId ? (
        <>
          <form action={accept}>
            <SubmitButton>{t(`${kind}Accept`)}</SubmitButton>
          </form>
          <form action={decline}>
            <SubmitButton secondary>{t('decline')}</SubmitButton>
          </form>
        </>
      ) : (
        <>
          <Link
            href={`/sign-up?redirect_url=${encodeURIComponent(path)}`}
            className={primary}
          >
            {t('signUp')}
          </Link>
          <Link
            href={`/sign-in?redirect_url=${encodeURIComponent(path)}`}
            className={secondary}
          >
            {t('signIn')}
          </Link>
        </>
      )}
      <p className="text-sm">{t(`${kind}Privacy`, names)}</p>
    </Frame>
  )
}

function Frame({
  art,
  title,
  children,
}: {
  /** Imagem ou a cena animada. */
  art: React.ReactNode
  title: string
  children: React.ReactNode
}) {
  return (
    <div className="dark relative grid min-h-dvh place-items-center overflow-hidden bg-[#1a0b47] px-5 py-8 font-[family-name:var(--font-geist-sans)] text-white">
      <div className="w-full max-w-md space-y-6 text-lg leading-snug text-violet-100">
        {typeof art === 'string' ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={art}
            alt=""
            className={
              art.includes('/passos/')
                ? 'aspect-[4/3] w-full rounded-3xl object-cover'
                : 'mx-auto h-56 w-auto'
            }
          />
        ) : (
          art
        )}
        <h1 className="text-balance break-words text-3xl font-black leading-[1.1] tracking-tight text-white">
          {title}
        </h1>
        {children}
      </div>
    </div>
  )
}
