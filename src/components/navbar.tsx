'use client'

import { useUser } from '@clerk/nextjs'
import {
  Flag,
  HelpCircle,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  UserRound,
  Search,
  ArrowDownLeft,
  ArrowUpRight,
  Tags,
  Bot,
  MessageCircle,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import { Input } from './ui/input'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog'

import { useSignOut } from '@/hooks/use-sign-out'
import { useSocialPending } from '@/hooks/use-social'
import { cn } from '@/lib/utils'
import { coverScreen, plainClick } from '@/components/cover-screen'
import { StreakPill } from './achievements/streak-pill'
import { usePlanGate } from './plans/plans-dialog'
import { CHAT_PATH } from './monny-call/voice-call-provider'
import { requestCreation } from '@/app/(dashboard)/assistente/creation-tabs'
import { readQuickLink } from '@/lib/quick-link'
import type { QuickAction } from './quick-action-dialogs'
import { Logo } from './logo'
import { NotificationDialog } from './notification-dialog'
import { ThemeSwitch } from './theme-switch'
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar'
import { Button } from './ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './ui/dropdown-menu'
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from './ui/sheet'

const items = [
  { label: 'dashboard', link: '/' },
  { label: 'transactions', link: '/transactions' },
  { label: 'assistant', link: '/assistente' },
  { label: 'savings', link: '/cofrinho' },
  { label: 'friends', link: '/amigos' },
  { label: 'saveMoney', link: '/economizar' },
  { label: 'manage', link: '/manage' },
] as const

const QuickActionDialogs = dynamic(() => import('./quick-action-dialogs'), {
  ssr: false,
})
const actions = [
  { key: 'income', label: 'quickDeposit', icon: ArrowDownLeft },
  { key: 'expanse', label: 'quickWithdrawal', icon: ArrowUpRight },
  { key: 'income-category', label: 'quickIncomeCategory', icon: Tags },
  { key: 'expanse-category', label: 'quickExpenseCategory', icon: Tags },
  { key: 'budget', label: 'quickBudget', icon: Bot },
  { key: 'monny', label: 'talkToMonny', icon: MessageCircle },
] as const
const normalized = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase()

function NavigationLinks({ onSelect }: { onSelect?: () => void }) {
  const t = useTranslations('Navbar')
  const pathname = usePathname()
  const router = useRouter()
  const allowed = usePlanGate()
  const selected = useRef<string>()
  const waiting = useSocialPending().data ?? 0
  return items.map(({ label, link }) => {
    const active =
      pathname === link || (link !== '/' && pathname.startsWith(link + '/'))
    return (
      <Link
        key={link}
        href={link}
        aria-current={active ? 'page' : undefined}
        onClick={async (event) => {
          const ordinaryClick = plainClick(event)
          const box = event.currentTarget.getBoundingClientRect()
          const x = event.clientX || box.left + box.width / 2
          const y = event.clientY || box.top + box.height / 2
          onSelect?.()
          selected.current = link
          if (!ordinaryClick || active) return
          event.preventDefault()
          // O Economizar continua respeitando a checagem de acesso.
          if (link === '/economizar' && !(await allowed())) return
          if (selected.current !== link) return
          await coverScreen({
            x,
            y,
            label: t(label),
          })
          router.push(link)
        }}
        className={cn(
          'flex min-h-11 items-center whitespace-nowrap rounded-xl px-3 text-sm font-semibold text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring',
          active &&
            'bg-orange-500/15 text-orange-400 ring-1 ring-orange-500/25',
        )}
      >
        {active && (
          <span
            aria-hidden="true"
            className="mr-2 size-2 rounded-full bg-orange-500"
          />
        )}
        {t(label)}
        {link === '/amigos' && waiting > 0 && (
          <span className="ml-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-rose-600 px-1 text-xs font-bold tabular-nums text-white">
            <span aria-hidden>{waiting > 9 ? '9+' : waiting}</span>
            <span className="sr-only">{t('waiting', { count: waiting })}</span>
          </span>
        )}
      </Link>
    )
  })
}

function AccountMenu({ isAdmin }: { isAdmin: boolean }) {
  const t = useTranslations('Navbar')
  const { user } = useUser()
  const { leaving, leaveAccount } = useSignOut()
  const initials = [user?.firstName, user?.lastName]
    .flatMap((name) => (name ? [name[0]] : []))
    .join('')
    .toUpperCase()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          aria-label={t('accountMenu')}
          className="size-11 rounded-full border-border bg-card font-bold text-foreground"
        >
          <Avatar className="size-10">
            {user?.hasImage && <AvatarImage src={user.imageUrl} alt="" />}
            <AvatarFallback className="bg-transparent">
              {initials || <UserRound aria-hidden="true" className="size-5" />}
            </AvatarFallback>
          </Avatar>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="min-w-56 rounded-xl border-border"
      >
        <DropdownMenuItem asChild>
          <Link href="/configuracoes">
            <Settings aria-hidden="true" className="mr-2 size-4" />
            {t('accountSettings')}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/primeiros-passos">
            <Flag aria-hidden="true" className="mr-2 size-4" />
            {t('firstSteps')}
          </Link>
        </DropdownMenuItem>
        {isAdmin && (
          <DropdownMenuItem asChild>
            <Link href="/admin">
              <ShieldCheck aria-hidden="true" className="mr-2 size-4" />
              {t('administration')}
            </Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled={leaving} onSelect={leaveAccount}>
          <LogOut aria-hidden="true" className="mr-2 size-4" />
          {t('signOut')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function Navbar({ isAdmin }: { isAdmin: boolean }) {
  const t = useTranslations('Navbar')
  const [menuOpen, setMenuOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [quickAction, setQuickAction] = useState<QuickAction | null>(null)
  const router = useRouter()
  const pathname = usePathname()
  const allowed = usePlanGate()
  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setSearchOpen(true)
      }
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [])
  useEffect(() => {
    // links de fora, como o toque nas costas do iPhone, já pedem o cadastro
    const link = readQuickLink(window.location.href)
    if (!link) return
    // sem o pedido no endereço, recarregar não abre o cadastro de novo
    window.history.replaceState(window.history.state, '', link.path)
    setQuickAction(link.action)
  }, [pathname])
  const searchTerm = normalized(query.trim())
  const matches = items.filter((item) =>
    normalized(t(item.label)).includes(searchTerm),
  )
  const matchingActions = actions.filter((item) =>
    normalized(t(item.label)).includes(searchTerm),
  )
  const selectAction = (key: (typeof actions)[number]['key']) => {
    setSearchOpen(false)
    setQuery('')
    if (key === 'monny') {
      router.push(CHAT_PATH)
      return
    }
    if (key === 'budget') {
      if (pathname === '/assistente' && requestCreation('assistant')) return
      router.push('/assistente?criar=teto#meus-assistentes')
      return
    }
    requestAnimationFrame(() => setQuickAction(key))
  }
  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur-xl">
      <nav
        aria-label={t('mainNavigation')}
        className="mx-auto flex min-h-16 w-full max-w-screen-2xl items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6"
      >
        <div className="flex min-w-0 items-center gap-2">
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="size-11 shrink-0 rounded-xl xl:hidden"
                aria-label={t('openMenu')}
              >
                <Menu aria-hidden="true" className="size-5" />
              </Button>
            </SheetTrigger>
            <SheetContent
              side="left"
              className="w-[min(85vw,380px)] border-border"
            >
              <SheetTitle className="mb-5">{t('navigation')}</SheetTitle>
              <div className="grid gap-1">
                <NavigationLinks onSelect={() => setMenuOpen(false)} />
              </div>
              <div className="mt-4 border-t pt-4 md:hidden">
                <ThemeSwitch />
              </div>
            </SheetContent>
          </Sheet>
          <Logo compact />
          {isAdmin && (
            <span className="hidden rounded-full border border-orange-500/40 bg-orange-500/10 px-2 py-0.5 text-xs font-bold text-orange-400 sm:inline">
              ADMIN
            </span>
          )}
        </div>
        <div className="hidden items-center gap-1 rounded-2xl border bg-card/60 p-1 xl:flex">
          <NavigationLinks />
        </div>
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <Button
            variant="outline"
            className="hidden h-10 gap-2 text-muted-foreground md:flex"
            onClick={() => setSearchOpen(true)}
            aria-label={t('searchShortcuts')}
          >
            <Search className="size-4" />
            <span className="hidden lg:max-xl:inline 2xl:inline">
              {t('search')}
            </span>
            <kbd className="ml-2 hidden rounded bg-muted px-1.5 py-0.5 text-xs lg:max-xl:inline 2xl:inline">
              Ctrl K
            </kbd>
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden"
            onClick={() => setSearchOpen(true)}
            aria-label={t('searchShortcuts')}
          >
            <Search className="size-5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="hidden sm:inline-flex"
            aria-label="Ver guia desta página"
            title="Ver guia desta página"
            onClick={() =>
              window.dispatchEvent(new Event('budget:replay-tour'))
            }
          >
            <HelpCircle aria-hidden="true" className="size-5" />
          </Button>
          <div className="hidden md:block">
            <ThemeSwitch />
          </div>
          <div className="hidden min-[400px]:block">
            <StreakPill />
          </div>
          <NotificationDialog />
          <AccountMenu isAdmin={isAdmin} />
        </div>
      </nav>
      <Dialog open={searchOpen} onOpenChange={setSearchOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{t('searchShortcuts')}</DialogTitle>
          </DialogHeader>
          <Input
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={async (event) => {
              if (event.key !== 'Enter') return
              event.preventDefault()
              if (matchingActions[0]) selectAction(matchingActions[0].key)
              else if (matches[0]) {
                if (matches[0].link === '/economizar' && !(await allowed()))
                  return
                setSearchOpen(false)
                setQuery('')
                router.push(matches[0].link)
              }
            }}
            placeholder={t('searchPlaceholder')}
            aria-label={t('search')}
          />
          <div
            className="max-h-72 space-y-1 overflow-y-auto"
            role="group"
            aria-label={t('searchShortcuts')}
          >
            {matchingActions.map(({ key, label, icon: Icon }) => (
              <Button
                key={key}
                variant="ghost"
                className="min-h-11 w-full justify-start gap-3 text-left"
                onClick={() => selectAction(key)}
              >
                <Icon aria-hidden className="size-4 shrink-0 text-orange-400" />
                {t(label)}
              </Button>
            ))}
            {matches.map((item) => (
              <Button
                key={item.link}
                variant="ghost"
                className="w-full justify-start"
                onClick={async () => {
                  if (item.link === '/economizar' && !(await allowed())) return
                  setSearchOpen(false)
                  setQuery('')
                  router.push(item.link)
                }}
              >
                {t(item.label)}
              </Button>
            ))}
            {query.trim().length >= 2 && (
              <Button
                variant="ghost"
                className="w-full justify-start text-orange-400"
                onClick={async () => {
                  if (!(await allowed())) return
                  setSearchOpen(false)
                  router.push(
                    `/economizar?busca=${encodeURIComponent(query.trim())}`,
                  )
                  setQuery('')
                }}
              >
                {t('searchEconomizar', { query: query.trim() })}
              </Button>
            )}
          </div>
        </DialogContent>
      </Dialog>
      {quickAction && (
        <QuickActionDialogs
          action={quickAction}
          onClose={() => setQuickAction(null)}
        />
      )}
    </header>
  )
}
