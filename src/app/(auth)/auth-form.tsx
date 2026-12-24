"use client";

import { SignIn, useAuth, useClerk, useSignIn, useSignUp } from "@clerk/nextjs";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";

import { ScreenReveal } from "@/components/screen-transition";

type Mode = "login" | "register" | "reset";
type Step = "details" | "code" | "password";

const inputStyle =
  "w-full rounded-xl border border-[#4e4878] bg-[#111126] px-3 py-3 text-sm text-[#f1edff] focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-400";
const linkStyle = "text-violet-300 underline underline-offset-4";
// código de erro do Clerk → chave em AuthForm
const errorKeys = {
  form_password_incorrect: "passwordIncorrect",
  form_identifier_not_found: "accountNotFound",
  form_identifier_exists: "emailExists",
  form_code_incorrect: "codeIncorrect",
  verification_expired: "codeExpired",
  form_password_length_too_short: "passwordTooShort",
  form_password_pwned: "passwordPwned",
  form_password_validation_failed: "passwordInvalid",
  too_many_requests: "tooManyAttempts",
  captcha_failed: "captchaFailed",
} as const;

function errorKey(error: unknown) {
  const code = (error as { errors?: { code?: string }[] } | null)?.errors?.[0]
    ?.code;
  return code && code in errorKeys
    ? errorKeys[code as keyof typeof errorKeys]
    : "failed";
}

export default function AuthForm({
  mode,
  destination = "/",
  termsUrl,
  chosenPlan,
}: {
  mode: Mode;
  destination?: string;
  termsUrl?: string;
  /** Plano escolhido na página pública, confirmado depois do cadastro. */
  chosenPlan?: string;
}) {
  const t = useTranslations("AuthForm");
  const { isSignedIn } = useAuth();
  const { signOut } = useClerk();
  const login = useSignIn();
  const registration = useSignUp();
  const [secondFactor, setSecondFactor] = useState(false);
  const [step, setStep] = useState<Step>("details");
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [alternative, setAlternative] = useState(false);
  const busy = useRef(false);
  const loaded = login.isLoaded && registration.isLoaded;
  const signIn = login.signIn;
  const signUp = registration.signUp;

  async function run(action: () => Promise<void>) {
    if (!loaded || busy.current) return;
    busy.current = true;
    setPending(true);
    setError("");
    setMessage("");
    try {
      await action();
    } catch (cause) {
      setError(t(errorKey(cause)));
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  async function complete(session: string, register = false) {
    const setActive = register ? registration.setActive : login.setActive;
    await setActive?.({ session });
    window.location.assign(destination);
  }

  async function handleSignIn(result: NonNullable<typeof signIn>) {
    if (result.status === "complete" && result.createdSessionId) {
      await complete(result.createdSessionId);
    } else if (
      result.status === "needs_second_factor" &&
      result.supportedSecondFactors?.some(
        (factor) => factor.strategy === "email_code",
      )
    ) {
      await result.prepareSecondFactor({ strategy: "email_code" });
      setSecondFactor(true);
      setStep("code");
    } else {
      setError(t("anotherMethodRequired"));
    }
  }

  async function sendCode() {
    if (mode === "register") {
      await signUp?.prepareEmailAddressVerification({ strategy: "email_code" });
    } else if (mode === "reset" && !secondFactor) {
      await signIn?.create({
        strategy: "reset_password_email_code",
        identifier: email,
      });
    } else {
      await signIn?.prepareSecondFactor({ strategy: "email_code" });
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const value = (name: string) => String(data.get(name) ?? "");

    void run(async () => {
      if (!signIn || !signUp) return;
      if (step === "code") {
        const code = value("code");
        if (!/^[0-9]{6}$/.test(code)) {
          setError(t("enterSixDigits"));
          return;
        }
        if (mode === "register") {
          const result = await signUp.attemptEmailAddressVerification({ code });
          if (result.status === "complete" && result.createdSessionId) {
            await complete(result.createdSessionId, true);
          } else {
            setError(t("missingInformation"));
          }
        } else if (mode === "reset" && !secondFactor) {
          const result = await signIn.attemptFirstFactor({
            strategy: "reset_password_email_code",
            code,
          });
          if (result.status === "needs_new_password") setStep("password");
          else setError(t("couldntValidateRecovery"));
        } else {
          const result = await signIn.attemptSecondFactor({
            strategy: "email_code",
            code,
          });
          if (result.status === "complete" && result.createdSessionId)
            await complete(result.createdSessionId);
          else setError(t("couldntConfirmAccess"));
        }
        return;
      }

      const password = value("password");
      if (step === "password") {
        if (password !== value("confirmation")) {
          setError(t("passwordsMustMatch"));
          return;
        }
        await handleSignIn(await signIn.resetPassword({ password }));
      } else if (mode === "register") {
        if (!termsUrl || data.get("terms") !== "on") {
          setError(t("acceptTerms"));
          return;
        }
        const details = { emailAddress: email, password, legalAccepted: true };
        try {
          await signUp.create({
            ...details,
            firstName: value("firstName").trim(),
          });
        } catch (cause) {
          const failure = (
            cause as {
              errors?: { code?: string; meta?: { paramName?: string } }[];
            }
          )?.errors?.[0];
          if (
            failure?.code !== "form_param_unknown" ||
            failure.meta?.paramName !== "first_name"
          )
            throw cause;
          await signUp.create(details);
        }
        await sendCode();
        setStep("code");
      } else if (mode === "reset" && !secondFactor) {
        try {
          await sendCode();
        } catch (cause) {
          if (
            (cause as { errors?: { code?: string }[] })?.errors?.[0]?.code !==
            "form_identifier_not_found"
          )
            throw cause;
        }
        setStep("code");
      } else {
        await handleSignIn(
          await signIn.create({ identifier: email, password }),
        );
      }
    });
  }

  if (mode === "reset" && step === "details" && isSignedIn)
    return (
      <section className="w-full space-y-4 rounded-3xl border border-[#413664] bg-[#16132b] p-6 shadow-2xl sm:p-8">
        <h1 className="text-3xl font-bold tracking-tight">
          {t("recoverPassword")}
        </h1>
        <p className="text-sm text-[#c4badb]">{t("alreadySignedIn")}</p>
        <button
          type="button"
          disabled={!loaded || pending}
          className={linkStyle}
          onClick={() =>
            void run(async () => {
              await signOut({
                redirectUrl:
                  "/forgot-password" +
                  (destination === "/"
                    ? ""
                    : "?redirect_url=" + encodeURIComponent(destination)),
              });
            })
          }
        >
          {t("signOutAndRecover")}
        </button>
        {error && (
          <p role="alert" className="text-sm text-rose-300">
            {error}
          </p>
        )}
      </section>
    );

  if (alternative)
    return (
      <div className="space-y-4">
        <SignIn
          routing="virtual"
          fallbackRedirectUrl={destination}
          signUpFallbackRedirectUrl={destination}
        />
        <button className={linkStyle} onClick={() => setAlternative(false)}>
          {t("backToEmailSignIn")}
        </button>
      </div>
    );

  const title =
    step === "code"
      ? t("checkYourEmail")
      : step === "password"
        ? t("createNewPassword")
        : {
            login: t("signInTitle"),
            register: t("signUpTitle"),
            reset: t("forgotTitle"),
          }[mode];
  const next =
    destination === "/"
      ? ""
      : "?redirect_url=" + encodeURIComponent(destination);
  return (
    <section className="w-full rounded-3xl border border-[#413664] bg-[#16132b] p-6 shadow-2xl sm:p-8">
      <ScreenReveal ready={Boolean(loaded)} />
      <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
      {chosenPlan && step === "details" && (
        <p className="mt-3 rounded-xl bg-violet-400/15 px-3 py-2.5 text-sm">
          {t("chosenPlan", { plan: chosenPlan })}
        </p>
      )}
      {step === "code" && (
        <p className="mt-2 break-words text-sm text-[#c4badb]">
          {t(mode === "reset" ? "recoveryCodeSentTo" : "enterCodeSentTo", {
            email,
          })}
        </p>
      )}
      <form key={step} className="mt-6 grid gap-4" onSubmit={submit}>
        {step === "details" && (
          <>
            {mode === "register" && (
              <label className="grid gap-2 text-sm">
                {t("firstName")}
                <input
                  className={inputStyle}
                  name="firstName"
                  autoComplete="given-name"
                  required
                />
              </label>
            )}
            <label className="grid gap-2 text-sm">
              {t("email")}
              <input
                className={inputStyle}
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </label>
          </>
        )}
        {(step === "password" || (step === "details" && mode !== "reset")) && (
          <label className="grid gap-2 text-sm">
            {step === "password" ? t("newPassword") : t("password")}
            <input
              className={inputStyle}
              name="password"
              type="password"
              required
              autoComplete={
                mode === "login" ? "current-password" : "new-password"
              }
            />
          </label>
        )}
        {step === "password" && (
          <label className="grid gap-2 text-sm">
            {t("confirmNewPassword")}
            <input
              className={inputStyle}
              name="confirmation"
              type="password"
              autoComplete="new-password"
              required
            />
          </label>
        )}
        {step === "code" && (
          <label className="grid gap-2 text-sm">
            {t("verificationCode")}
            <input
              className={
                inputStyle + " text-center font-mono text-2xl tracking-[.25em]"
              }
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              required
              onChange={(event) => {
                event.target.value = event.target.value.replace(/\D/g, "");
              }}
            />
          </label>
        )}
        {mode === "register" &&
          step === "details" &&
          (termsUrl ? (
            <div className="flex items-center gap-2 text-sm">
              <input id="terms" type="checkbox" name="terms" required />
              <label htmlFor="terms">
                {t.rich("agreeToTerms", {
                  terms: (chunks) => (
                    <a
                      className={linkStyle}
                      href={termsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {chunks}
                    </a>
                  ),
                })}
              </label>
            </div>
          ) : (
            <p className="text-sm text-violet-200">{t("signUpUnavailable")}</p>
          ))}
        {mode === "register" && <div id="clerk-captcha" />}
        <button
          disabled={!loaded || pending || (mode === "register" && !termsUrl)}
          className="min-h-12 rounded-xl bg-gradient-to-r from-violet-300 to-sky-400 px-3 font-bold text-slate-950 disabled:opacity-50"
        >
          {pending
            ? t("pleaseWait")
            : step === "code"
              ? t("verifyCode")
              : step === "password"
                ? t("resetPassword")
                : {
                    login: t("signIn"),
                    register: t("createAccount"),
                    reset: t("sendCode"),
                  }[mode]}
        </button>
      </form>
      {error && (
        <p role="alert" className="mt-3 text-sm text-rose-300">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="mt-3 text-sm text-violet-200">
          {message}
        </p>
      )}
      <div className="mt-5 flex flex-wrap gap-4 text-sm">
        {step === "code" && (
          <button
            type="button"
            disabled={pending}
            className={linkStyle}
            onClick={() =>
              void run(async () => {
                await sendCode();
                setMessage(t("codeResent"));
              })
            }
          >
            {t("resendCode")}
          </button>
        )}
        {mode === "login" ? (
          <>
            <Link className={linkStyle} href={"/forgot-password" + next}>
              {t("forgotPassword")}
            </Link>
            <Link className={linkStyle} href={"/sign-up" + next}>
              {t("createAccount")}
            </Link>
            <button className={linkStyle} onClick={() => setAlternative(true)}>
              {t("otherMethods")}
            </button>
          </>
        ) : (
          <Link className={linkStyle} href={"/sign-in" + next}>
            {t("backToSignIn")}
          </Link>
        )}
      </div>
    </section>
  );
}
