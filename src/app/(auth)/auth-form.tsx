"use client";

import { useAuth, useClerk, useSignIn, useSignUp } from "@clerk/nextjs";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";

type Mode = "login" | "register" | "reset";
type Step = "details" | "code" | "password";

const inputStyle =
  "w-full rounded-xl border border-[#4e4878] bg-[#111126] px-3 py-3 text-sm text-[#f1edff] focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-400";
const linkStyle = "text-violet-300 underline underline-offset-4";
const errors: Record<string, string> = {
  form_password_incorrect: "Senha incorreta.",
  form_identifier_not_found: "Não foi possível entrar com os dados informados.",
  form_identifier_exists: "Já existe uma conta com esse e-mail.",
  form_code_incorrect: "Código incorreto. Confira os dígitos.",
  verification_expired: "O código expirou. Solicite um novo.",
  form_password_length_too_short: "A senha é muito curta.",
  form_password_pwned: "Escolha uma senha que você ainda não tenha usado.",
  form_password_validation_failed: "A senha não atende aos requisitos.",
  too_many_requests: "Muitas tentativas. Aguarde antes de tentar novamente.",
  captcha_failed: "Não foi possível confirmar a verificação. Tente novamente.",
};

function translatedError(error: unknown) {
  const detail = (error as { errors?: { code?: string; longMessage?: string; message?: string }[] } | null)?.errors?.[0];
  const code = detail?.code;
  return (
    (code && errors[code]) ||
    detail?.longMessage || detail?.message ||
    "Não foi possível concluir esta etapa. Tente novamente."
  );
}

export default function AuthForm({
  mode,
  destination = "/",
  termsUrl,
}: {
  mode: Mode;
  destination?: string;
  termsUrl?: string;
}) {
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
  const busy = useRef(false);
  const loaded = login.isLoaded && registration.isLoaded;
  const signIn = login.signIn;
  const signUp = registration.signUp;

  useEffect(() => {
    if (isSignedIn && mode !== 'reset') window.location.replace(destination);
  }, [isSignedIn, mode, destination]);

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
      setError(translatedError(cause));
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
      setError(
        "Sua conta exige outro método de acesso. Use as opções adicionais.",
      );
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
          setError("Digite os seis dígitos do código.");
          return;
        }
        if (mode === "register") {
          const result = await signUp.attemptEmailAddressVerification({ code });
          if (result.status === "complete" && result.createdSessionId) {
            await complete(result.createdSessionId, true);
          } else {
            setError("Ainda faltam informações para concluir o cadastro.");
          }
        } else if (mode === "reset" && !secondFactor) {
          const result = await signIn.attemptFirstFactor({
            strategy: "reset_password_email_code",
            code,
          });
          if (result.status === "needs_new_password") setStep("password");
          else setError("Não foi possível validar a recuperação de senha.");
        } else {
          const result = await signIn.attemptSecondFactor({
            strategy: "email_code",
            code,
          });
          if (result.status === "complete" && result.createdSessionId)
            await complete(result.createdSessionId);
          else setError("Não foi possível confirmar o acesso.");
        }
        return;
      }

      const password = value("password");
      if (step === "password") {
        if (password !== value("confirmation")) {
          setError("As senhas precisam ser iguais.");
          return;
        }
        await handleSignIn(await signIn.resetPassword({ password }));
      } else if (mode === "register") {
        if (!termsUrl || data.get("terms") !== "on") {
          setError("Leia e aceite os Termos de Serviço para criar sua conta.");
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
        <h1 className="text-3xl font-bold tracking-tight">Recuperar senha</h1>
        <p className="text-sm text-[#c4badb]">
          Você já está conectado. Saia da sua conta para solicitar um código de
          recuperação.
        </p>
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
          Sair e recuperar senha
        </button>
        {error && (
          <p role="alert" className="text-sm text-rose-300">
            {error}
          </p>
        )}
      </section>
    );

  const title =
    step === "code"
      ? "Verifique seu e-mail"
      : step === "password"
        ? "Crie uma nova senha"
        : {
            login: "Entre na sua conta",
            register: "Crie sua conta",
            reset: "Esqueceu sua senha?",
          }[mode];
  const next =
    destination === "/"
      ? ""
      : "?redirect_url=" + encodeURIComponent(destination);
  return (
    <section className="w-full rounded-3xl border border-[#413664] bg-[#16132b] p-6 shadow-2xl sm:p-8">
      <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
      {step === "code" && (
        <p className="mt-2 break-words text-sm text-[#c4badb]">
          {mode === "reset"
            ? "Se existir uma conta, o código será enviado para "
            : "Digite o código enviado para "}
          {email}.
        </p>
      )}
      <form key={step} className="mt-6 grid gap-4" onSubmit={submit}>
        {step === "details" && (
          <>
            {mode === "register" && (
              <label className="grid gap-2 text-sm">
                Nome
                <input
                  className={inputStyle}
                  name="firstName"
                  autoComplete="given-name"
                  required
                />
              </label>
            )}
            <label className="grid gap-2 text-sm">
              E-mail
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
            {step === "password" ? "Nova senha" : "Senha"}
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
            Confirme a nova senha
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
            Código de verificação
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
                Li e aceito os{" "}
                <a
                  className={linkStyle}
                  href={termsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Termos de Serviço
                </a>
                .
              </label>
            </div>
          ) : (
            <p className="text-sm text-violet-200">
              Cadastro indisponível até a publicação dos Termos de Serviço.
            </p>
          ))}
        {mode === "register" && <div id="clerk-captcha" />}
        <button
          disabled={!loaded || pending || (mode === "register" && !termsUrl)}
          className="min-h-12 rounded-xl bg-gradient-to-r from-violet-300 to-sky-400 px-3 font-bold text-slate-950 disabled:opacity-50"
        >
          {pending
            ? "Aguarde…"
            : step === "code"
              ? "Verificar código"
              : step === "password"
                ? "Redefinir senha"
                : {
                    login: "Entrar",
                    register: "Criar conta",
                    reset: "Enviar código",
                  }[mode]}
        </button>
      </form>
      {step === 'details' && mode !== 'reset' && (
        <div className="mt-4 grid gap-2 sm:grid-cols-2" aria-label="Acesso com conta social">
          <button type="button" disabled={!loaded || pending} onClick={() => void socialLogin('oauth_google')} className="min-h-11 rounded-xl border border-[#4e4878] px-4 text-sm font-semibold text-white hover:bg-violet-500/10 disabled:opacity-50">Continuar com Google</button>
          <button type="button" disabled={!loaded || pending} onClick={() => void socialLogin('oauth_apple')} className="min-h-11 rounded-xl border border-[#4e4878] px-4 text-sm font-semibold text-white hover:bg-violet-500/10 disabled:opacity-50">Continuar com Apple</button>
        </div>
      )}
      {step === 'details' && mode === 'register' && termsUrl && (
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
      <div className="mt-5 flex flex-wrap gap-4 text-sm">
        {step === "code" && (
          <button
            type="button"
            disabled={pending}
            className={linkStyle}
            onClick={() =>
              void run(async () => {
                await sendCode();
                setMessage(
                  "Se o envio estiver disponível, você receberá um novo código.",
                );
              })
            }
          >
            Reenviar código
          </button>
        )}
        {mode === "login" ? (
          <>
            <Link className={linkStyle} href={"/forgot-password" + next}>
              Esqueci minha senha
            </Link>
            <Link className={linkStyle} href={"/sign-up" + next}>
              Criar conta
            </Link>
          </>
        ) : (
          <Link className={linkStyle} href={"/sign-in" + next}>
            Voltar ao login
          </Link>
        )}
      </div>
    </section>
  );
}
