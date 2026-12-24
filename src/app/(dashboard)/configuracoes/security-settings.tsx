"use client";

import { useReverification, useUser } from "@clerk/nextjs";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { syncVerifiedPrimaryEmail } from "../_actions/settings";

type Feedback = { kind: "error" | "success"; text: string };
type Identity = NonNullable<ReturnType<typeof useUser>["user"]>;
type Email = Identity["emailAddresses"][number];

// código de erro do Clerk → chave em SecuritySettings
const errorKeys = {
  form_password_incorrect: "passwordIncorrect",
  form_password_pwned: "passwordPwned",
  form_password_length_too_short: "passwordTooShort",
  form_identifier_exists: "emailInUse",
  form_code_incorrect: "codeIncorrect",
  verification_expired: "codeExpired",
  too_many_requests: "tooManyAttempts",
} as const;

function failureKey(cause: unknown) {
  const code = (cause as { errors?: { code?: string }[] } | null)?.errors?.[0]
    ?.code;
  return code && code in errorKeys
    ? errorKeys[code as keyof typeof errorKeys]
    : "failed";
}

function useAccountAction() {
  const t = useTranslations("SecuritySettings");
  const active = useRef(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>();
  async function run(action: () => Promise<void>) {
    if (active.current) return;
    active.current = true;
    setBusy(true);
    setFeedback(undefined);
    try {
      await action();
    } catch (error) {
      setFeedback({ kind: "error", text: t(failureKey(error)) });
    } finally {
      active.current = false;
      setBusy(false);
    }
  }
  return { busy, feedback, setFeedback, run };
}

function Status({ feedback }: { feedback?: Feedback }) {
  if (!feedback) return null;
  return (
    <p
      role={feedback.kind === "error" ? "alert" : "status"}
      className="text-sm"
    >
      {feedback.text}
    </p>
  );
}

export function EmailSettings({ suggestedEmail }: { suggestedEmail?: string }) {
  const t = useTranslations("SecuritySettings");
  const { user } = useUser();
  const router = useRouter();
  const [candidate, setCandidate] = useState<Email>();
  const { busy, feedback, setFeedback, run } = useAccountAction();
  const prepare = useReverification(async (address: string) => {
    if (!user) throw new Error();
    return (
      user.emailAddresses.find(
        ({ emailAddress }) =>
          emailAddress.toLowerCase() === address.toLowerCase(),
      ) ?? (await user.createEmailAddress({ email: address }))
    );
  });
  const makePrimary = useReverification(async (id: string) => {
    if (!user) throw new Error();
    return user.update({ primaryEmailAddressId: id });
  });

  async function send(address: Email) {
    await address.prepareVerification({ strategy: "email_code" });
    setFeedback({
      kind: "success",
      text: t("codeSentToNewEmail"),
    });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void run(async () => {
      if (!candidate) {
        const address = await prepare(String(data.get("email")).trim());
        if (!address) return;
        setCandidate(address);
        if (address.verification.status !== "verified") await send(address);
        return;
      }
      const verified =
        candidate.verification.status === "verified"
          ? candidate
          : await candidate.attemptVerification({
              code: String(data.get("code")),
            });
      if (verified.verification.status !== "verified") throw new Error();
      setCandidate(verified);
      if (
        user?.primaryEmailAddress?.id !== verified.id &&
        !(await makePrimary(verified.id))
      )
        return;
      await syncVerifiedPrimaryEmail();
      await user?.reload();
      setCandidate(undefined);
      router.refresh();
      setFeedback({ kind: "success", text: t("primaryEmailUpdated") });
    });
  }

  const needsCode = candidate && candidate.verification.status !== "verified";
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("primaryEmail")}</CardTitle>
        <CardDescription className="break-all">
          {user?.primaryEmailAddress?.emailAddress ??
            (user ? "Nenhum e-mail cadastrado" : "Carregando o e-mail de acesso…")}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form
          key={candidate?.id ?? "new-email"}
          onSubmit={submit}
          className="grid gap-3"
        >
          {!candidate && (
            <label className="grid gap-1 text-sm">
              Novo e-mail
              {t("newEmail")}
              <Input name="email" type="email" autoComplete="email" defaultValue={suggestedEmail} required />
            </label>
          )}
          {needsCode && (
            <label className="grid gap-1 text-sm">
              {t("codeSentTo", { email: candidate.emailAddress })}
              <Input
                name="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
                required
              />
            </label>
          )}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={!user || busy}>
              {busy
                ? t("pleaseWait")
                : !candidate
                  ? t("sendCode")
                  : needsCode
                    ? t("verifyAndChange")
                    : t("useAsPrimary")}
            </Button>
            {needsCode && (
              <Button
                variant="outline"
                type="button"
                disabled={busy}
                onClick={() => void run(() => send(candidate))}
              >
                {t("resend")}
              </Button>
            )}
            {candidate && (
              <Button
                variant="ghost"
                type="button"
                disabled={busy}
                onClick={() => {
                  setCandidate(undefined);
                  setFeedback(undefined);
                }}
              >
                {t("back")}
              </Button>
            )}
          </div>
          <Status feedback={feedback} />
        </form>
      </CardContent>
    </Card>
  );
}

export function PasswordSettings() {
  const t = useTranslations("SecuritySettings");
  const { user } = useUser();
  const { busy, feedback, setFeedback, run } = useAccountAction();
  const change = useReverification(
    async (currentPassword: string, newPassword: string) => {
      if (!user) throw new Error();
      await user.updatePassword({
        currentPassword: user.passwordEnabled ? currentPassword : undefined,
        newPassword,
        signOutOfOtherSessions: true,
      });
      return true;
    },
  );

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const password = String(data.get("password"));
    void run(async () => {
      if (password !== data.get("confirmation")) {
        setFeedback({ kind: "error", text: t("passwordsMustMatch") });
        return;
      }
      if (await change(String(data.get("current") ?? ""), password)) {
        form.reset();
        setFeedback({ kind: "success", text: t("passwordUpdated") });
      }
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("passwordAndSignInMethods")}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4">
        {user?.externalAccounts.length || user?.web3Wallets.length ? (
          <ul
            aria-label={t("connectedMethods")}
            className="flex flex-wrap gap-2 text-sm"
          >
            {user.externalAccounts.map((account) => (
              <li className="rounded-full border px-3 py-1" key={account.id}>
                {account.provider.replace(/^oauth_/, "")}
              </li>
            ))}
            {user.web3Wallets.map((wallet) => (
              <li className="rounded-full border px-3 py-1" key={wallet.id}>
                {t("wallet", { ending: wallet.web3Wallet.slice(-6) })}
              </li>
            ))}
          </ul>
        ) : null}
        <form className="grid gap-3" onSubmit={submit}>
          {user?.passwordEnabled && (
            <label className="grid gap-1 text-sm">
              {t("currentPassword")}
              <Input
                type="password"
                name="current"
                autoComplete="current-password"
                required
              />
            </label>
          )}
          <label className="grid gap-1 text-sm">
            {t("newPassword")}
            <Input
              type="password"
              name="password"
              autoComplete="new-password"
              required
            />
          </label>
          <label className="grid gap-1 text-sm">
            {t("confirmNewPassword")}
            <Input
              type="password"
              name="confirmation"
              autoComplete="new-password"
              required
            />
          </label>
          <Button
            className="justify-self-start"
            type="submit"
            disabled={!user || busy}
          >
            {user?.passwordEnabled ? t("changePassword") : t("createPassword")}
          </Button>
          <Status feedback={feedback} />
        </form>
      </CardContent>
    </Card>
  );
}
