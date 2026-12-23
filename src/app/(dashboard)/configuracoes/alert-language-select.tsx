"use client";

import { Check, ChevronsUpDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import type { AlertLanguage, AlertLanguageOption } from "@/lib/alert-languages";
import { cn } from "@/lib/utils";

/** Idioma dos avisos enviados para fora do app. Nulo: segue o idioma do app. */
export function AlertLanguageSelect({
  value,
  appLanguage,
  options,
  disabled,
  onChange,
}: {
  value: AlertLanguage | null;
  appLanguage: AlertLanguage;
  options: AlertLanguageOption[];
  disabled?: boolean;
  onChange: (language: AlertLanguage | null) => void;
}) {
  const t = useTranslations("NotificationChannels");
  const id = useId();
  const [open, setOpen] = useState(false);
  const nameOf = (code: AlertLanguage) =>
    options.find((option) => option.code === code)?.name ?? code;
  const sameAsApp = t("sameAsApp", { language: nameOf(appLanguage) });
  const select = (language: AlertLanguage | null) => {
    setOpen(false);
    onChange(language);
  };
  const check = (selected: boolean) => (
    <Check
      className={cn("ml-auto h-4 w-4 shrink-0", !selected && "opacity-0")}
    />
  );

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{t("alertLanguage")}</Label>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            id={id}
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={open}
            aria-describedby={`${id}-hint`}
            className="w-full justify-between font-normal"
            disabled={disabled}
          >
            <span className="truncate">
              {value ? nameOf(value) : sameAsApp}
            </span>
            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-80 p-0" align="start">
          <Command>
            <CommandInput placeholder={t("searchLanguage")} />
            <CommandList>
              <CommandEmpty>{t("noLanguage")}</CommandEmpty>
              <CommandGroup>
                <CommandItem
                  value="app"
                  keywords={[sameAsApp]}
                  onSelect={() => select(null)}
                >
                  {sameAsApp}
                  {check(!value)}
                </CommandItem>
                {options.map(({ code, name, nativeName }) => (
                  <CommandItem
                    key={code}
                    value={code}
                    // acha "alemao" sem acento e pelo nome no próprio idioma
                    keywords={[
                      name,
                      nativeName,
                      name.normalize("NFD").replace(/[\u0300-\u036f]/g, ""),
                    ]}
                    onSelect={() => select(code)}
                  >
                    {name}
                    <span
                      lang={code.replace("_", "-")}
                      dir="auto"
                      className="ml-2 truncate text-muted-foreground"
                    >
                      {nativeName}
                    </span>
                    {check(value === code)}
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      <p id={`${id}-hint`} className="text-sm text-muted-foreground">
        {t("alertLanguageHint")}
      </p>
    </div>
  );
}
