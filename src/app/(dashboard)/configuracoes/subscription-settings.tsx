"use client";

import { useMutation } from "@tanstack/react-query";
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
import { cancelSubscription } from "../planos/actions";

export function SubscriptionSettings({
  plan,
  accessUntil,
  refundUntil,
  canceled,
}: {
  plan: string;
  accessUntil: string;
  /** Data limite do reembolso, ou null se o prazo já passou. */
  refundUntil: string | null;
  canceled: boolean;
}) {
  const t = useTranslations("SubscriptionSettings");
  const [open, setOpen] = useState(false);
  const refund = refundUntil !== null;
  const cancel = useMutation({
    mutationFn: () => cancelSubscription(refund),
    onSuccess: (result) => {
      setOpen(false);
      if (!result) toast.error(t("deadlinePassed"));
      else toast.success(t(result === "refunded" ? "refunded" : "wontRenew"));
    },
    onError: () => toast.error(t("failed")),
  });

  return (
    <section
      id="assinatura"
      aria-labelledby="subscription-heading"
      className="mt-8 scroll-mt-24"
    >
      <h2 id="subscription-heading" className="mb-3 text-xl font-semibold">
        {t("title")}
      </h2>
      <Card>
        <CardHeader>
          <CardTitle>{t("plan", { plan })}</CardTitle>
          <CardDescription>
            {t(canceled ? "endsOn" : "renewsOn", { date: accessUntil })}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          {refund ? (
            <p>{t("refundInfo", { date: refundUntil })}</p>
          ) : (
            !canceled && <p>{t("periodInfo", { date: accessUntil })}</p>
          )}
          <div className="flex flex-wrap gap-2">
            {(refund || !canceled) && (
              <AlertDialog
                open={open}
                onOpenChange={(next) => !cancel.isPending && setOpen(next)}
              >
                <AlertDialogTrigger asChild>
                  <Button variant="outline">
                    {t(refund ? "cancelRefund" : "cancel")}
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>{t("confirmTitle")}</AlertDialogTitle>
                    <AlertDialogDescription>
                      {refund
                        ? t("confirmRefund")
                        : t("confirmPeriod", { date: accessUntil })}
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel disabled={cancel.isPending}>
                      {t("keep")}
                    </AlertDialogCancel>
                    <Button
                      variant="destructive"
                      disabled={cancel.isPending}
                      onClick={() => cancel.mutate()}
                    >
                      {t(cancel.isPending ? "canceling" : "confirm")}
                    </Button>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}
            <Button variant="ghost" asChild>
              <Link href="/planos">{t("seePlans")}</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}
