"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export async function subscriptionRequest(
  method: "POST" | "DELETE" | "PUT",
  body: object,
  fallbackMessage: string,
) {
  const response = await fetch("/api/push/subscriptions", {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok || response.redirected) {
    const result = await response.json().catch(() => null);
    throw new Error(result?.error || fallbackMessage);
  }
  return response;
}

function keyBytes(value: string) {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(
    atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "=")),
    (char) => char.charCodeAt(0),
  );
}

/** Liga e desliga o push neste aparelho. */
export function PushCard({
  publicKey,
  disabled = false,
  onBusyChange,
}: {
  publicKey?: string;
  disabled?: boolean;
  onBusyChange?: (busy: boolean) => void;
}) {
  const t = useTranslations("AccountSettings");
  const failure = t("couldntUpdateNotificationsOnThisDevice");
  const [registration, setRegistration] = useState<ServiceWorkerRegistration>();
  const [subscription, setSubscription] = useState<PushSubscription | null>(
    null,
  );
  const [staleSubscription, setStaleSubscription] =
    useState<PushSubscription | null>(null);
  const [pushStatus, setPushStatus] = useState("");
  const [pushBusy, setPushBusy] = useState(false);

  useEffect(() => {
    if (!publicKey) {
      setPushStatus(t("pushNotificationsArentSetUpIn"));
      return;
    }
    if (
      !window.isSecureContext ||
      !("serviceWorker" in navigator) ||
      !("PushManager" in window) ||
      !("Notification" in window)
    ) {
      setPushStatus(t("pushNeedsACompatibleBrowserAnd"));
      return;
    }
    let active = true;
    setPushStatus(t("gettingNotificationsReadyOnThisDevice"));
    navigator.serviceWorker
      .register("/sw.js")
      .then(() => navigator.serviceWorker.ready)
      .then(async (worker) => {
        const current = await worker.pushManager.getSubscription();
        const browserKey = current?.options.applicationServerKey;
        const key = keyBytes(publicKey);
        const oldKey = Boolean(
          browserKey &&
          (browserKey.byteLength !== key.length ||
            !new Uint8Array(browserKey).every(
              (byte, index) => byte === key[index],
            )),
        );
        const registered =
          current && !oldKey
            ? await subscriptionRequest(
                "PUT",
                { endpoint: current.endpoint },
                failure,
              )
                .then((response) => response.json())
                .then((data) => data.active === true)
                .catch(() => false)
            : false;
        if (!active) return;
        setRegistration(worker);
        setSubscription(registered ? current : null);
        setStaleSubscription(oldKey ? current : null);
        setPushStatus(
          Notification.permission === "denied"
            ? t("notificationsAreBlockedInThisBrowsers")
            : registered
              ? t("pushIsOnForThisDevice")
              : current
                ? t("clickTurnOnToRegisterThis")
                : Notification.permission === "default"
                  ? t("whenYouTurnItOnThe")
                  : t("pushIsOffForThisDevice"),
        );
      })
      .catch(() => {
        if (active) setPushStatus(t("couldntGetPushReadyReloadThe"));
      });
    return () => {
      active = false;
    };
  }, [publicKey]);

  async function togglePush() {
    if (!registration || !publicKey) return;
    setPushBusy(true);
    onBusyChange?.(true);
    try {
      if (subscription) {
        await subscriptionRequest(
          "DELETE",
          {
            endpoint: subscription.endpoint,
          },
          failure,
        );
        setSubscription(null);
        setPushStatus(t("pushIsOffForThisDevice"));
        await subscription.unsubscribe();
      } else {
        if (staleSubscription) {
          await staleSubscription.unsubscribe();
          setStaleSubscription(null);
          await subscriptionRequest(
            "DELETE",
            {
              endpoint: staleSubscription.endpoint,
            },
            failure,
          ).catch(() => undefined);
        }
        // A chamada direta a partir do clique permite ao navegador solicitar permissão.
        const device = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: keyBytes(publicKey),
        });
        try {
          await subscriptionRequest("POST", device.toJSON(), failure);
        } catch (error) {
          await device.unsubscribe().catch(() => false);
          throw error;
        }
        setSubscription(device);
        setPushStatus(t("pushIsOnForThisDevice"));
      }
    } catch (error) {
      setPushStatus(
        Notification.permission === "denied"
          ? t("notificationsAreBlockedInThisBrowsers")
          : error instanceof Error
            ? error.message
            : t("couldntUpdatePush"),
      );
    } finally {
      setPushBusy(false);
      onBusyChange?.(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("pushNotifications")}</CardTitle>
        <CardDescription>{t("getBudgetAlertsInThisBrowser")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm" role="status">
          {pushStatus}
        </p>
        <Button
          type="button"
          variant="outline"
          disabled={!registration || pushBusy || disabled}
          onClick={togglePush}
        >
          {subscription ? t("turnOffOnThisDevice") : t("turnOnForThisDevice")}
        </Button>
      </CardContent>
    </Card>
  );
}
