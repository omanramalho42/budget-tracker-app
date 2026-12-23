"use client";

import { useClerk, useUser } from "@clerk/nextjs";
import { useTranslations } from "next-intl";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { saveDisplayName } from "../_actions/settings";
import { EmailSettings, PasswordSettings } from "./security-settings";

async function subscriptionRequest(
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

export default function AccountSettings({
  profile,
  publicKey,
  channels,
}: {
  profile: { firstName: string | null; lastName: string | null };
  publicKey?: string;
  channels: ReactNode;
}) {
  const t = useTranslations("AccountSettings");
  const failure = t("couldntUpdateNotificationsOnThisDevice");
  const { signOut } = useClerk();
  const { user } = useUser();
  const [photoBusy, setPhotoBusy] = useState(false);
  const [firstName, setFirstName] = useState(profile.firstName ?? "");
  const [lastName, setLastName] = useState(profile.lastName ?? "");
  const [saving, setSaving] = useState(false);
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

  async function savePhoto(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const photo = new FormData(form).get("photo");
    if (!user || photoBusy || !(photo instanceof File) || !photo.size) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(photo.type)) {
      toast.error(t("chooseAPngJpegOrWebp"));
      return;
    }
    setPhotoBusy(true);
    try {
      await user.setProfileImage({ file: photo });
      form.reset();
      toast.success(t("photoUpdated"));
    } catch {
      toast.error(t("couldntUpdateThePhoto"));
    } finally {
      setPhotoBusy(false);
    }
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    try {
      await saveDisplayName({ firstName, lastName });
      toast.success(t("profileSaved"));
    } catch {
      toast.error(t("couldntSaveTheProfile"));
    } finally {
      setSaving(false);
    }
  }

  async function togglePush() {
    if (!registration || !publicKey) return;
    setPushBusy(true);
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
    }
  }

  async function leaveAccount() {
    setPushBusy(true);
    try {
      const worker =
        "serviceWorker" in navigator
          ? await navigator.serviceWorker.getRegistration()
          : undefined;
      const device = await worker?.pushManager?.getSubscription();
      if (device) {
        try {
          await subscriptionRequest(
            "DELETE",
            { endpoint: device.endpoint },
            failure,
          );
        } finally {
          await device.unsubscribe();
        }
      }
    } catch {
      toast.error(t("couldntConfirmThatPushWasTurned"));
    } finally {
      try {
        await signOut({ redirectUrl: "/sign-in" });
      } finally {
        setPushBusy(false);
      }
    }
  }

  return (
    <div className="grid gap-8">
      <section
        id="conta"
        aria-labelledby="account-heading"
        className="scroll-mt-24"
      >
        <h2 id="account-heading" className="mb-3 text-xl font-semibold">
          {t("account")}
        </h2>
        <div className="grid items-start gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>{t("profile")}</CardTitle>
              <CardDescription>
                {t("yourNameAppearsInTheDashboard")}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form
                className="mb-5 space-y-3 border-b pb-5"
                onSubmit={savePhoto}
              >
                <Avatar className="size-12">
                  {user?.hasImage && <AvatarImage src={user.imageUrl} alt="" />}
                  <AvatarFallback>
                    {firstName.trim()[0]?.toUpperCase() ?? "?"}
                  </AvatarFallback>
                </Avatar>
                <label className="grid gap-1 text-sm">
                  {t("profilePhoto")}
                  <Input
                    type="file"
                    name="photo"
                    accept="image/png,image/jpeg,image/webp"
                    required
                  />
                </label>
                <Button
                  type="submit"
                  variant="outline"
                  disabled={!user || photoBusy}
                >
                  {photoBusy ? t("saving") : t("updatePhoto")}
                </Button>
              </form>
              <form className="space-y-4" onSubmit={saveProfile}>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="space-y-1 text-sm">
                    <span>{t("firstName")}</span>
                    <Input
                      autoComplete="given-name"
                      required
                      maxLength={60}
                      value={firstName}
                      onChange={(event) => setFirstName(event.target.value)}
                    />
                  </label>
                  <label className="space-y-1 text-sm">
                    <span>{t("lastName")}</span>
                    <Input
                      autoComplete="family-name"
                      maxLength={100}
                      value={lastName}
                      onChange={(event) => setLastName(event.target.value)}
                    />
                  </label>
                </div>
                <Button type="submit" disabled={saving}>
                  {saving ? t("saving") : t("saveProfile")}
                </Button>
              </form>
            </CardContent>
          </Card>
          <EmailSettings />
          <PasswordSettings />
          <Card>
            <CardHeader>
              <CardTitle>{t("session")}</CardTitle>
            </CardHeader>
            <CardContent>
              <Button
                type="button"
                variant="outline"
                onClick={leaveAccount}
                disabled={pushBusy}
              >
                {t("signOut")}
              </Button>
            </CardContent>
          </Card>
        </div>
      </section>
      <section
        id="notificacoes"
        aria-labelledby="notifications-heading"
        className="scroll-mt-24"
      >
        <h2 id="notifications-heading" className="mb-3 text-xl font-semibold">
          {t("notifications")}
        </h2>
        <div className="grid items-start gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>{t("pushNotifications")}</CardTitle>
              <CardDescription>
                {t("getBudgetAlertsInThisBrowser")}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm" role="status">
                {pushStatus}
              </p>
              <Button
                type="button"
                variant="outline"
                disabled={!registration || pushBusy}
                onClick={togglePush}
              >
                {subscription
                  ? t("turnOffOnThisDevice")
                  : t("turnOnForThisDevice")}
              </Button>
            </CardContent>
          </Card>
          {channels}
        </div>
      </section>
    </div>
  );
}
