'use client'

import { useTranslations } from 'next-intl'
import React, { useState } from 'react'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { Button, buttonVariants } from './ui/button'

import { Logo, LogoMobile } from './logo'
import { ThemeSwitch } from './theme-switch'

import { cn } from '@/lib/utils'
import { Sheet, SheetContent, SheetTrigger } from './ui/sheet'
import { Menu, Settings, ShieldCheck } from 'lucide-react'
import { NotificationDialog } from './notification-dialog'

const items = [
  { label: 'dashboard' as const, link: '/' },
  { label: 'transactions' as const, link: '/transactions' },
  { label: 'assistant' as const, link: '/assistente' },
  { label: 'savings' as const, link: '/cofrinho' },
  { label: 'saveMoney' as const, link: '/economizar' },
  { label: 'manage' as const, link: '/manage' },
]

type NavbarLabel = (typeof items)[number]['label']

interface NavbarItemProps {
  label: NavbarLabel
  link: string
  onClickCallback?: () => void
}

export const Navbar = ({ isAdmin }: { isAdmin: boolean }) => {
  return (
    <>
      <DesktopNavbar isAdmin={isAdmin} />
      <MobileNavbar isAdmin={isAdmin} />
    </>
  )
}

function AccountControls({ isAdmin }: { isAdmin: boolean }) {
  const t = useTranslations('Navbar')
  return (
    <>
      {isAdmin && (
        <Button variant="ghost" size="icon" asChild>
          <Link href="/admin" aria-label={t('adminPanel')}>
            <ShieldCheck className="h-5 w-5" />
          </Link>
        </Button>
      )}
      <NotificationDialog />
      <Button variant="ghost" size="icon" asChild>
        <Link href="/configuracoes" aria-label={t('settings')}>
          <Settings className="h-5 w-5" />
        </Link>
      </Button>
    </>
  )
}

function NavbarItem({ label, link, onClickCallback }: NavbarItemProps) {
  const t = useTranslations('Navbar')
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
        {t(label)}
      </Link>
      {isActive && (
        <div className="absolute -bottom-[2px] left-1/2 hidden h-[2px] w-[80%] -translate-x-1/2 rounded-xl bg-foreground lg:block"></div>
      )}
    </div>
  )
}

function DesktopNavbar({ isAdmin }: { isAdmin: boolean }) {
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
          <ThemeSwitch />
          <AccountControls isAdmin={isAdmin} />
        </div>
      </nav>
    </div>
  )
}

function MobileNavbar({ isAdmin }: { isAdmin: boolean }) {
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
          <ThemeSwitch />
          <AccountControls isAdmin={isAdmin} />
        </div>
      </nav>
    </div>
  )
}
