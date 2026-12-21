'use client'

import React, { useState } from 'react'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { UserButton } from '@clerk/nextjs'

import { Button, buttonVariants } from './ui/button'

import { Logo, LogoMobile } from './logo'
import { ThemeSwitch } from './theme-switch'

import { cn } from '@/lib/utils'
import { Sheet, SheetContent, SheetTrigger } from './ui/sheet'
import { Bell, Menu } from 'lucide-react'
import { useUnreadNotifications } from '@/hooks/use-unread-notifications'

type NavbarLabel =
  | 'Painel'
  | 'Transações'
  | 'Assistente'
  | 'Cofrinho'
  | 'Notificações'
  | 'Gerenciar'

interface ItemsProps {
  label: NavbarLabel
  link: string
}

const items: ItemsProps[] = [
  { label: 'Painel', link: '/' },
  { label: 'Transações', link: '/transactions' },
  { label: 'Assistente', link: '/assistente' },
  { label: 'Cofrinho', link: '/cofrinho' },
  { label: 'Notificações', link: '/notificacoes' },
  { label: 'Gerenciar', link: '/manage' },
]

interface NavbarItemProps {
  label: NavbarLabel
  link: string
  onClickCallback?: () => void
}

export const Navbar = () => {
  return (
    <>
      <DesktopNavbar />
      <MobileNavbar />
    </>
  )
}

function NotificationBell() {
  const { data: unread = 0 } = useUnreadNotifications()
  return (
    <Link
      href="/notificacoes"
      className={cn(
        buttonVariants({ variant: 'ghost', size: 'icon' }),
        'relative',
      )}
      aria-label={
        unread > 0 ? `Notificações (${unread} não lidas)` : 'Notificações'
      }
    >
      <Bell className="h-5 w-5" />
      {unread > 0 && (
        <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-semibold leading-none text-white">
          {unread > 99 ? '99+' : unread}
        </span>
      )}
    </Link>
  )
}

function NavbarItem({ label, link, onClickCallback }: NavbarItemProps) {
  const pathname = usePathname()
  const isActive: boolean = pathname === link

  return (
    <div className="relative flex items-center">
      <Link
        href={link}
        className={cn(
          buttonVariants({
            variant: 'ghost',
          }),
          'w-full justify-start text-lg text-muted-foreground hover:text-foreground',
          isActive && 'text-foreground',
        )}
        onClick={() => {
          if (onClickCallback) {
            onClickCallback()
          }
        }}
      >
        {label}
      </Link>
      {isActive && (
        <div className="absolute -bottom-[2px] left-1/2 hidden h-[2px] w-[80%] -translate-x-1/2 rounded-xl bg-foreground lg:block"></div>
      )}
    </div>
  )
}

function DesktopNavbar() {
  return (
    <div className="hidden border-separate border-b bg-background lg:block">
      <nav className="mx-auto flex w-full max-w-screen-2xl items-center justify-between gap-2 px-4 sm:px-6 lg:px-8">
        <div className="flex h-[80px] min-h-[60px] items-center gap-x-4">
          <Logo />
          <div className="flex h-full">
            {items.map((item) => {
              return (
                <NavbarItem
                  key={item.label}
                  link={item.link}
                  label={item.label}
                />
              )
            })}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <NotificationBell />
          <ThemeSwitch />
          <UserButton afterSignOutUrl="/sign-in" />
        </div>
      </nav>
    </div>
  )
}

function MobileNavbar() {
  const [isOpen, setIsOpen] = useState<boolean>(false)

  return (
    <div className="block border-separate bg-background lg:hidden">
      <nav className="mx-auto flex w-full max-w-screen-2xl items-center justify-between gap-2 px-4 sm:px-6 lg:px-8">
        <Sheet open={isOpen} onOpenChange={setIsOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon">
              <Menu />
            </Button>
          </SheetTrigger>
          <SheetContent className="w-[min(85vw,400px)]" side="left">
            <Logo />
            <div className="flex flex-col gap-1 pt-4">
              {items.map((item) => {
                return (
                  <NavbarItem
                    key={item.label}
                    link={item.link}
                    label={item.label}
                    onClickCallback={() => setIsOpen((prev) => !prev)}
                  />
                )
              })}
            </div>
          </SheetContent>
        </Sheet>
        <div className="flex h-[80px] min-h-[60px] items-center gap-x-4">
          <LogoMobile />
        </div>
        <div className="flex items-center gap-2">
          <NotificationBell />
          <ThemeSwitch />
          <UserButton fallback="/sign-in" />
        </div>
      </nav>
    </div>
  )
}
