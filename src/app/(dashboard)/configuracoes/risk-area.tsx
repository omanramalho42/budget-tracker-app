"use client";

import { useMutation } from "@tanstack/react-query";
import { TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ResetAccount } from "../_actions/reset-account";

/** O que este navegador guarda dos dados da conta. */
const SAVED_HERE = [
  "@overview-filters:",
  "@transactions-date-filter:",
  "budget-tracker-diagnosis",
  "economizar:",
];

function forgetSavedHere() {
  try {
    for (const key of Object.keys(localStorage))
      if (SAVED_HERE.some((prefix) => key.startsWith(prefix)))
        localStorage.removeItem(key);
  } catch {
    // sem acesso ao armazenamento, também não há nada guardado
  }
}

export function RiskArea() {
  const t = useTranslations("RiskArea");
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const word = t("word");
  const confirmed = typed.trim().toUpperCase() === word;
  const reset = useMutation({
    mutationFn: () => ResetAccount(),
    onSuccess: () => {
      forgetSavedHere();
      // recarrega tudo: nada do que estava em memória vale mais
      window.location.assign("/wizard");
    },
    onError: () => toast.error(t("failed")),
  });
  const busy = reset.isPending || reset.isSuccess;

  return (
    <section
      id="risco"
      aria-labelledby="risk-heading"
      className="mt-8 scroll-mt-24"
    >
      <h2
        id="risk-heading"
        className="mb-3 flex items-center gap-2 text-xl font-semibold text-red-700 dark:text-red-400"
      >
        <TriangleAlert aria-hidden="true" className="size-5" />
        {t("title")}
      </h2>
      <Card className="border-red-500/50">
        <CardHeader>
          <CardTitle>{t("resetTitle")}</CardTitle>
          <CardDescription>{t("resetDescription")}</CardDescription>
        </CardHeader>
        <CardContent>
          <AlertDialog
            open={open}
            onOpenChange={(next) => {
              if (busy) return;
              setOpen(next);
              setTyped("");
            }}
          >
            <AlertDialogTrigger asChild>
              <Button variant="destructive">{t("reset")}</Button>
            </AlertDialogTrigger>
            <AlertDialogContent className="max-h-[90dvh] overflow-y-auto">
              <AlertDialogHeader>
                <AlertDialogTitle>{t("confirmTitle")}</AlertDialogTitle>
                <AlertDialogDescription>
                  {t("confirmDescription")}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <div className="space-y-3 text-sm">
                <p>
                  <b>{t("deletedLabel")}</b> {t("deleted")}
                </p>
                <p>
                  <b>{t("keptLabel")}</b> {t("kept")}
                </p>
                <p className="text-muted-foreground">
                  {t.rich("exportFirst", {
                    link: (text) => (
                      <Link className="underline" href="/transactions">
                        {text}
                      </Link>
                    ),
                  })}
                </p>
              </div>
              <form
                className="grid gap-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (confirmed && !busy) reset.mutate();
                }}
              >
                <label className="grid gap-1 text-sm">
                  {t("typeToConfirm", { word })}
                  <Input
                    value={typed}
                    onChange={(event) => setTyped(event.target.value)}
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    disabled={busy}
                  />
                </label>
                <AlertDialogFooter>
                  <AlertDialogCancel type="button" disabled={busy}>
                    {t("cancel")}
                  </AlertDialogCancel>
                  <Button
                    type="submit"
                    variant="destructive"
                    disabled={!confirmed || busy}
                  >
                    {t(busy ? "resetting" : "confirm")}
                  </Button>
                </AlertDialogFooter>
              </form>
            </AlertDialogContent>
          </AlertDialog>
        </CardContent>
      </Card>
    </section>
  );
}
