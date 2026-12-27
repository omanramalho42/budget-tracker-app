"use client";

import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { achievementsKey } from "@/components/achievements/use-achievements";
import { Button } from "@/components/ui/button";
import {
  hasOldKey,
  keyBytes,
  pushPlace,
  subscriptionRequest,
  syncSubscription,
} from "@/lib/push-client";
import { PhoneGuide } from "./phone-guide";

/** Sem isso, um service worker que não ativa deixaria a tela esperando sempre. */
const READY_MS = 10_000;

const readyWorker = () =>
  Promise.race([
    navigator.serviceWorker
      .register("/sw.js")
      .then(() => navigator.serviceWorker.ready),
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error("timeout")), READY_MS),
    ),
  ]);

/**
 * Liga e desliga o push neste aparelho, no próprio toque. A opção sempre
 * responde: quando não dá para ligar, o toque mostra o motivo.
 */
export function PushToggle({ publicKey }: { publicKey?: string }) {
  const t = useTranslations("AccountSettings");
  const client = useQueryClient();
  const failure = t("couldntUpdateNotificationsOnThisDevice");
  const [subscription, setSubscription] = useState<PushSubscription | null>(
    null,
  );
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [guide, setGuide] = useState(false);
  // um toque vale mais do que a conferência que ainda estava em andamento
  const round = useRef(0);
  const changing = useRef(false);
  const checking = useRef<Promise<unknown>>(Promise.resolve());

  /** Por que este aparelho não pode receber push, ou null se pode. */
  const obstacle = useCallback(() => {
    if (!publicKey) return t("pushNotificationsArentSetUpIn");
    const place = pushPlace(
      navigator,
      window.matchMedia("(display-mode: standalone)").matches,
    );
    if (
      !window.isSecureContext ||
      !("serviceWorker" in navigator) ||
      !("PushManager" in window) ||
      !("Notification" in window)
    )
      return t(
        place === "ios-app"
          ? "pushNeedsNewerIos"
          : "pushNeedsACompatibleBrowserAnd",
      );
    if (Notification.permission === "denied")
      return t(
        place === "ios-app"
          ? "pushBlockedIosApp"
          : place === "android-app"
            ? "pushBlockedAndroidApp"
            : "notificationsAreBlockedInThisBrowsers",
      );
    return null;
  }, [publicKey, t]);

  useEffect(() => {
    const check = async () => {
      const current = ++round.current;
      const show = (text: string, device: PushSubscription | null = null) => {
        if (current !== round.current) return;
        setSubscription(device);
        setStatus(text);
      };
      const reason = obstacle();
      if (reason || !publicKey) return show(reason ?? "");
      try {
        const { active } = await syncSubscription(
          await readyWorker(),
          publicKey,
        );
        show(
          active
            ? t("pushIsOnForThisDevice")
            : Notification.permission === "default"
              ? t("whenYouTurnItOnThe")
              : t("pushIsOffForThisDevice"),
          active,
        );
      } catch {
        // não deu para conferir: a opção fica como estava
        if (current === round.current)
          setStatus(t("couldntGetPushReadyReloadThe"));
      }
    };
    setStatus(t("gettingNotificationsReadyOnThisDevice"));
    checking.current = check();
    // a pessoa pode voltar depois de liberar os avisos nos ajustes do celular
    const back = () => {
      if (document.visibilityState === "visible" && !changing.current)
        checking.current = Promise.all([checking.current, check()]);
    };
    document.addEventListener("visibilitychange", back);
    return () => {
      round.current++;
      document.removeEventListener("visibilitychange", back);
    };
  }, [obstacle, publicKey, t]);

  async function turnOff(device: PushSubscription) {
    // a conferência em andamento poderia registrar o aparelho de novo
    await checking.current;
    await subscriptionRequest("DELETE", { endpoint: device.endpoint }, failure);
    try {
      if (!(await device.unsubscribe())) {
        const worker = await readyWorker();
        if ((await worker.pushManager.getSubscription())?.endpoint === device.endpoint)
          throw new Error(failure);
      }
    } catch (error) {
      await subscriptionRequest("POST", device.toJSON(), failure);
      throw error;
    }
    setSubscription(null);
    setStatus(t("pushIsOffForThisDevice"));
  }

  async function turnOn(key: string) {
    // primeiro de tudo: o iPhone só mostra o pedido se ele vier direto do toque
    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      setGuide(true);
      throw new Error(obstacle() ?? t("whenYouTurnItOnThe"));
    }
    await checking.current;
    const worker = await readyWorker().catch(() => {
      throw new Error(t("couldntGetPushReadyReloadThe"));
    });
    const old = await worker.pushManager.getSubscription();
    if (old && hasOldKey(old, key)) {
      await old.unsubscribe();
      await subscriptionRequest(
        "DELETE",
        { endpoint: old.endpoint },
        failure,
      ).catch(() => undefined);
    }
    const device = await worker.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: keyBytes(key),
    });
    try {
      await subscriptionRequest("POST", device.toJSON(), failure);
    } catch (error) {
      await device.unsubscribe().catch(() => false);
      throw error;
    }
    setSubscription(device);
    setStatus(t("pushIsOnForThisDevice"));
    void client.invalidateQueries({ queryKey: achievementsKey });
  }

  async function toggle() {
    if (changing.current) return;
    const reason = obstacle();
    if ((reason && !subscription) || !publicKey) {
      setStatus(reason ?? "");
      toast.error(reason);
      // sem a chave do servidor, não há o que fazer no aparelho
      if (publicKey) setGuide(true);
      return;
    }
    round.current++;
    changing.current = true;
    setBusy(true);
    try {
      if (subscription) await turnOff(subscription);
      else await turnOn(publicKey);
    } catch (error) {
      // o texto do navegador vem em inglês e não ajuda
      const message =
        error instanceof Error && !(error instanceof DOMException)
          ? error.message
          : t("couldntUpdatePush");
      setStatus(message);
      toast.error(message);
    } finally {
      changing.current = false;
      setBusy(false);
    }
  }

  async function sendTest() {
    if (!subscription) return;
    setBusy(true);
    try {
      await subscriptionRequest(
        "POST",
        { endpoint: subscription.endpoint },
        t("couldntSendTest"),
        "/api/push/test",
      );
      toast.success(t("testSent"));
    } catch (error) {
      toast.error(
        error instanceof Error && !(error instanceof DOMException)
          ? error.message
          : t("couldntSendTest"),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <label className="flex items-start gap-3 text-sm">
        <input
          type="checkbox"
          className="mt-1"
          checked={Boolean(subscription)}
          disabled={busy}
          onChange={toggle}
        />
        <span>
          <strong>{t("pushNotifications")}</strong>
          <span className="block text-muted-foreground" role="status">
            {status}
          </span>
        </span>
      </label>
      {subscription && (
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="ml-6"
          disabled={busy}
          onClick={sendTest}
        >
          {t("sendTest")}
        </Button>
      )}
      <PhoneGuide about="push" open={guide} onOpenChange={setGuide} />
    </div>
  );
}
