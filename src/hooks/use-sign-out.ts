import { useClerk } from "@clerk/nextjs";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";

import { subscriptionRequest } from "@/lib/push-client";

export function useSignOut() {
  const t = useTranslations("AccountSettings");
  const { signOut } = useClerk();
  const [leaving, setLeaving] = useState(false);

  async function leaveAccount() {
    setLeaving(true);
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
            t("couldntUpdateNotificationsOnThisDevice"),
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
        setLeaving(false);
      }
    }
  }

  return { leaving, leaveAccount };
}
