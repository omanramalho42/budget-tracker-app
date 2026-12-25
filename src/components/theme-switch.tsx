"use client";

import { useTranslations } from "next-intl";
import * as React from "react";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import { saveAppearance } from "@/app/(dashboard)/_actions/settings";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export const ThemeSwitch = () => {
  const t = useTranslations("ThemeSwitch");
  const { theme, setTheme } = useTheme();

  async function chooseTheme(nextTheme: "light" | "dark" | "system") {
    const previous = theme ?? "dark";
    setTheme(nextTheme);
    const color = document.documentElement.dataset.accent ?? "purple";
    try {
      await saveAppearance({ themeMode: nextTheme, accentColor: color });
    } catch {
      setTheme(previous);
      toast.error("Não foi possível salvar o tema.");
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="icon">
          <Sun className="h-[1.2rem] w-[1.2rem] rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
          <Moon className="absolute h-[1.2rem] w-[1.2rem] rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
          <span className="sr-only">{t("changeTheme")}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => void chooseTheme("light")}>
          {t("light")}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => void chooseTheme("dark")}>
          {t("dark")}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => void chooseTheme("system")}>
          {t("system")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
