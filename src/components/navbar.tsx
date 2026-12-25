"use client";

import { useUser } from "@clerk/nextjs";
import { Menu, Settings, ShieldCheck, UserRound } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useRef, useState } from "react";

import { cn } from "@/lib/utils";
import { StreakPill } from "./achievements/streak-pill";
import { usePlanGate } from "./plans/plans-dialog";
import { Logo } from "./logo";
import { NotificationDialog } from "./notification-dialog";
import { ThemeSwitch } from "./theme-switch";
import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar";
import { Button } from "./ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "./ui/sheet";

const items = [
  { label: "dashboard", link: "/" },
  { label: "transactions", link: "/transactions" },
  { label: "assistant", link: "/assistente" },
  { label: "savings", link: "/cofrinho" },
  { label: "saveMoney", link: "/economizar" },
  { label: "manage", link: "/manage" },
] as const;

function NavigationLinks({ onSelect }: { onSelect?: () => void }) {
  const t = useTranslations("Navbar");
  const pathname = usePathname();
  const router = useRouter();
  const allowed = usePlanGate();
  const selected = useRef<string>();
  return items.map(({ label, link }) => {
    const active =
      pathname === link || (link !== "/" && pathname.startsWith(link + "/"));
    return (
      <Link
        key={link}
        href={link}
        aria-current={active ? "page" : undefined}
        onClick={async (event) => {
          onSelect?.();
          selected.current = link;
          // o Economizar só abre com plano; em outra aba, a própria página avisa
          if (link !== "/economizar" || event.metaKey || event.ctrlKey || event.shiftKey) return;
          event.preventDefault();
          if ((await allowed()) && selected.current === link) router.push(link);
        }}
        className={cn(
          "flex min-h-11 items-center whitespace-nowrap rounded-xl px-3 text-sm font-semibold text-muted-foreground transition-colors hover:bg-violet-500/10 hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-500",
          active && "bg-violet-500/15 text-violet-800 dark:text-violet-200",
        )}
      >
        {t(label)}
      </Link>
    );
  });
}

function AccountMenu({ isAdmin }: { isAdmin: boolean }) {
  const t = useTranslations("Navbar");
  const { user } = useUser();
  const initials = [user?.firstName, user?.lastName]
    .flatMap((name) => (name ? [name[0]] : []))
    .join("")
    .toUpperCase();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          aria-label={t("accountMenu")}
          className="size-11 rounded-full border-violet-400/40 bg-violet-500/10 font-bold text-violet-800 dark:text-violet-200"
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
        className="min-w-56 rounded-xl border-violet-500/25"
      >
        <DropdownMenuItem asChild>
          <Link href="/configuracoes">
            <Settings aria-hidden="true" className="mr-2 size-4" />
            {t("accountSettings")}
          </Link>
        </DropdownMenuItem>
        {isAdmin && (
          <DropdownMenuItem asChild>
            <Link href="/admin">
              <ShieldCheck aria-hidden="true" className="mr-2 size-4" />
              {t("administration")}
            </Link>
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function Navbar({ isAdmin }: { isAdmin: boolean }) {
  const t = useTranslations("Navbar");
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <header className="sticky top-0 z-40 border-b border-violet-500/20 bg-gradient-to-r from-violet-50/95 via-background to-blue-50/95 backdrop-blur-xl dark:from-[#13102a]/95 dark:to-[#0d1a32]/95">
      <nav
        aria-label={t("mainNavigation")}
        className="mx-auto flex min-h-16 w-full max-w-screen-2xl items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6"
      >
        <div className="flex items-center gap-2">
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="size-11 shrink-0 rounded-xl xl:hidden"
                aria-label={t("openMenu")}
              >
                <Menu aria-hidden="true" className="size-5" />
              </Button>
            </SheetTrigger>
            <SheetContent
              side="left"
              className="w-[min(85vw,380px)] border-violet-500/25"
            >
              <SheetTitle className="mb-5">{t("navigation")}</SheetTitle>
              <div className="grid gap-1">
                <NavigationLinks onSelect={() => setMenuOpen(false)} />
              </div>
              <div className="mt-4 border-t pt-4 md:hidden">
                <ThemeSwitch />
              </div>
            </SheetContent>
          </Sheet>
          <Logo compact />
        </div>
        <div className="hidden items-center gap-1 rounded-2xl border border-violet-500/15 bg-background/60 p-1 xl:flex">
          <NavigationLinks />
        </div>
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <div className="hidden md:block">
            <ThemeSwitch />
          </div>
          <StreakPill />
          <NotificationDialog />
          <AccountMenu isAdmin={isAdmin} />
        </div>
      </nav>
    </header>
  );
}
