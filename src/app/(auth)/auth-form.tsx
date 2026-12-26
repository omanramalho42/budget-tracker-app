"use client";

import { useAuth, useClerk, useSignIn, useSignUp } from "@clerk/nextjs";
import { useTranslations } from "next-intl";
import Link from "next/link";
import Image from "next/image";
import { useRef, useState, type FormEvent } from "react";

import { ScreenReveal } from "@/components/screen-transition";

import { CodeStep } from "./code-step";

type Mode = "login" | "register" | "reset";
type Step = "details" | "code" | "password";

const inputStyle =
  "min-h-12 w-full rounded-xl border border-[#5a4b70] bg-[#130f1b] px-4 py-3 text-sm text-[#f7f3ff] placeholder:text-[#a99bbd] focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-400";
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

type ClerkEnvironment = {
  __unstable__environment?: {
    userSettings?: { authenticatableSocialStrategies?: string[] };
  } | null;
};

function enabledSocial(clerk: unknown) {
  return (
    (clerk as ClerkEnvironment).__unstable__environment?.userSettings
      ?.authenticatableSocialStrategies ?? []
  ).filter((name) => name === "oauth_google" || name === "oauth_apple");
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
  const clerk = useClerk();
  const { signOut } = clerk;
  const login = useSignIn();
  const registration = useSignUp();
  const [secondFactor, setSecondFactor] = useState(false);
  const [step, setStep] = useState<Step>("details");
  const [email, setEmail] = useState("");
  const [firstName, setFirstName] = useState("");
  const [codeSentAt, setCodeSentAt] = useState(0);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const busy = useRef(false);
  const loaded = login.isLoaded && registration.isLoaded;
  const signIn = login.signIn;
  const signUp = registration.signUp;

  // só aparecem os acessos ligados no painel do Clerk; os outros dariam erro
  const social = loaded ? enabledSocial(clerk) : [];

  async function socialLogin(strategy: 'oauth_google' | 'oauth_apple') {
    await run(async () => {
      if (isSignedIn) {
        window.location.replace(destination);
        return;
      }
      const resource = mode === 'register' ? signUp : signIn;
      if (!resource) return;
      await resource.authenticateWithRedirect({
        strategy,
        redirectUrl: '/sso-callback',
        redirectUrlComplete: destination,
      });
    });
  }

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

  function askForCode() {
    setCodeSentAt(Date.now());
    setStep("code");
  }

  function editDetails() {
    setSecondFactor(false);
    setError("");
    setMessage("");
    setStep("details");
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
      askForCode();
    } else {
      setError(t("anotherMethodRequired"));
    }
  }

  async function sendCode() {
    if (mode === "register") {
      await signUp?.prepareEmailAddressVerification({ strategy: "email_code" });
    } else if (mode === "reset" && !secondFactor) {
      try {
        await signIn?.create({
          strategy: "reset_password_email_code",
          identifier: email,
        });
      } catch (cause) {
        // não revela se o e-mail tem conta, nem no primeiro envio nem no reenvio
        if (
          (cause as { errors?: { code?: string }[] })?.errors?.[0]?.code !==
          "form_identifier_not_found"
        )
          throw cause;
      }
    } else {
      await signIn?.prepareSecondFactor({ strategy: "email_code" });
    }
  }

  async function verifyCode(code: string) {
    let accepted = false;
    await run(async () => {
      if (!signIn || !signUp) return;
      if (!/^[0-9]{6}$/.test(code)) {
        setError(t("enterSixDigits"));
      } else if (mode === "register") {
        const result = await signUp.attemptEmailAddressVerification({ code });
        if (result.status === "complete" && result.createdSessionId) {
          await complete(result.createdSessionId, true);
          accepted = true;
        } else setError(t("missingInformation"));
      } else if (mode === "reset" && !secondFactor) {
        const result = await signIn.attemptFirstFactor({
          strategy: "reset_password_email_code",
          code,
        });
        if (result.status === "needs_new_password") {
          setStep("password");
          accepted = true;
        } else setError(t("couldntValidateRecovery"));
      } else {
        const result = await signIn.attemptSecondFactor({
          strategy: "email_code",
          code,
        });
        if (result.status === "complete" && result.createdSessionId) {
          await complete(result.createdSessionId);
          accepted = true;
        } else setError(t("couldntConfirmAccess"));
      }
    });
    return accepted;
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const value = (name: string) => String(data.get(name) ?? "");

    void run(async () => {
      if (!signIn || !signUp) return;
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
            firstName: firstName.trim(),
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
        askForCode();
      } else if (mode === "reset" && !secondFactor) {
        await sendCode();
        askForCode();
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

  const title =
    step === "password"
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
  const mascot = mode === 'login' ? '/monny/login.png' : mode === 'register' ? '/monny/register.png' : '/monny/recover.png';
  const mascotDesktop = mode === 'login'
    ? 'lg:-left-[235px] lg:-bottom-8 lg:h-[390px] lg:w-[292px]'
    : mode === 'register'
      ? 'lg:-right-[250px] lg:-bottom-5 lg:h-[220px] lg:w-[310px]'
      : 'lg:-right-[205px] lg:-bottom-6 lg:h-[252px] lg:w-[252px]';
  const mascotMobile = mode === 'login'
    ? 'h-44 w-40 -mb-11'
    : mode === 'register'
      ? 'h-36 w-52 -mb-9'
      : 'h-40 w-40 -mb-10';
  return (
    <div className="relative w-full">
      <Image src={mascot} alt="" aria-hidden="true" width={240} height={200} priority={mode === 'login'} className={`pointer-events-none relative z-0 mx-auto object-contain lg:hidden ${mascotMobile}`} />
      <Image src={mascot} alt="" aria-hidden="true" width={310} height={390} priority={mode === 'login'} className={`pointer-events-none absolute z-0 hidden object-contain lg:block ${mascotDesktop}`} />
    <section className={`relative z-10 w-full rounded-[24px] border border-[#4d3b65] bg-[#1a1424] ${step === "code" ? "p-3 pb-7 sm:p-4 sm:pb-10" : "p-6 sm:p-9"} shadow-[0_24px_80px_rgba(0,0,0,.38)]`}>
      <ScreenReveal ready={Boolean(loaded)} />
      {step === "code" ? (
        <CodeStep
          email={email}
          description={t(
            mode === "reset" && !secondFactor
              ? "recoveryCodeSent"
              : "codeSentToEmail",
          )}
          sentAt={codeSentAt}
          pending={pending}
          error={error}
          message={message}
          alternative={
            // no segundo fator a senha já foi conferida
            mode === "login" || secondFactor
              ? undefined
              : {
                  href: "/sign-in" + next,
                  label: t(
                    mode === "reset" ? "signInWithPassword" : "haveAccount",
                  ),
                }
          }
          onVerify={verifyCode}
          onResend={() =>
            void run(async () => {
              await sendCode();
              setCodeSentAt(Date.now());
              setMessage(t("codeResent"));
            })
          }
          onBack={editDetails}
        />
      ) : (
        <>
          <h1 className="text-[28px] font-bold tracking-tight sm:text-[30px]">{title}</h1>
          {chosenPlan && step === "details" && (
            <p className="mt-3 rounded-xl bg-violet-400/15 px-3 py-2.5 text-sm">
              {t("chosenPlan", { plan: chosenPlan })}
            </p>
          )}
          {step === 'details' && mode !== 'reset' && (
            <p className="mt-1 text-sm leading-relaxed text-[#beb0d0]">{mode === 'login' ? t('signInTitle') : t('signUpTitle')}</p>
          )}
          <form key={step} className="mt-7 grid gap-4" onSubmit={submit}>
            {step === "details" && (
              <>
                {mode === "register" && (
                  <label className="grid gap-2 text-sm">
                    {t("firstName")}
                    <input
                      className={inputStyle}
                      name="firstName"
                      autoComplete="given-name"
                      value={firstName}
                      onChange={(event) => setFirstName(event.target.value)}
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
                      placeholder="nome@exemplo.com"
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
              className="min-h-12 rounded-xl bg-gradient-to-r from-[#b995ff] to-[#8a5ced] px-3 font-bold text-[#150b26] shadow-[0_6px_22px_rgba(124,72,223,.2)] transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-300 disabled:opacity-50"
            >
              {pending
                ? t("pleaseWait")
                : step === "password"
                  ? t("resetPassword")
                  : {
                      login: t("signIn"),
                      register: t("createAccount"),
                      reset: t("sendCode"),
                    }[mode]}
            </button>
          </form>
          {step === 'details' && mode !== 'reset' && social.length > 0 && (
            <div className="mt-6 space-y-3" aria-label="Acesso com conta social">
              <div className="flex items-center gap-3 text-xs text-[#b8a9ca]"><span className="h-px flex-1 bg-[#554662]" /><span>ou continue com</span><span className="h-px flex-1 bg-[#554662]" /></div>
              {social.includes('oauth_google') && <button type="button" disabled={!loaded || pending} onClick={() => void socialLogin('oauth_google')} className="flex min-h-11 w-full items-center justify-center gap-3 rounded-xl border border-[#5a4b70] bg-[#241b2d] px-4 text-sm font-semibold text-[#f7f3ff] transition hover:bg-[#332440] focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-300 disabled:opacity-50"><span aria-hidden="true" className="font-bold text-[#c9a5ff]">G</span> Google</button>}
              {social.includes('oauth_apple') && <button type="button" disabled={!loaded || pending} onClick={() => void socialLogin('oauth_apple')} className="flex min-h-11 w-full items-center justify-center rounded-xl border border-[#5a4b70] bg-[#241b2d] px-4 text-sm font-semibold text-[#f7f3ff] transition hover:bg-[#332440] focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-300 disabled:opacity-50">Apple</button>}
            </div>
          )}
          {step === 'details' && mode === 'register' && termsUrl && social.length > 0 && (
            <p className="mt-3 text-xs text-[#c4badb]">Ao continuar com uma conta social, você aceita os <a className={linkStyle} href={termsUrl} target="_blank" rel="noopener noreferrer">Termos de Serviço</a>.</p>
          )}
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
          <div className="mt-7 flex flex-wrap justify-center gap-x-2 gap-y-4 text-center text-sm">
            {mode === "login" ? (
              <>
                <Link className={linkStyle} href={"/forgot-password" + next}>
                  {t("forgotPassword")}
                </Link>
                <span className="w-full text-[#beb0d0]">Ainda não tem conta? <Link className={linkStyle} href={"/sign-up" + next}>Criar conta</Link></span>
              </>
            ) : (
              <Link className={linkStyle} href={"/sign-in" + next}>
                {t("backToSignIn")}
              </Link>
            )}
          </div>
        </>
      )}
    </section>
    </div>
  );
}
