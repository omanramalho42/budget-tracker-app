"use client";

import { useClerk, useUser } from "@clerk/nextjs";
import { useTranslations } from "next-intl";
import { useState, type FormEvent, type ReactNode } from "react";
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
import { PushCard, subscriptionRequest } from "./push-card";
import { EmailSettings, PasswordSettings } from "./security-settings";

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
  const [pushBusy, setPushBusy] = useState(false);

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
      // o número no ícone é de quem está saindo
      await navigator.clearAppBadge?.().catch(() => {});
      try {
        await signOut({ redirectUrl: "/" });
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
          <PushCard
            publicKey={publicKey}
            disabled={pushBusy}
            onBusyChange={setPushBusy}
          />
          {channels}
        </div>
      </section>
    </div>
  );
}
