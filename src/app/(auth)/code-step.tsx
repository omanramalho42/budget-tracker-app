"use client";

import { REGEXP_ONLY_DIGITS } from "input-otp";
import {
  Asterisk,
  AtSign,
  ChevronLeft,
  KeyRound,
  Loader2,
  RotateCcw,
  X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useEffect, useState } from "react";

import { InputOTP } from "@/components/ui/input-otp";
import { cn } from "@/lib/utils";

const CODE_LENGTH = 6;
// o Clerk recusa um novo envio antes disso
const RESEND_SECONDS = 30;

const focusStyle =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-300";
const rowStyle =
  "flex min-h-12 w-full items-center gap-3 rounded-xl bg-[#2b2238] px-4 text-sm font-semibold";

function useSecondsLeft(sentAt: number) {
  const [now, setNow] = useState(sentAt);
  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, [sentAt]);
  return Math.max(0, Math.ceil(RESEND_SECONDS - (now - sentAt) / 1000));
}

/** Etapa em que a pessoa digita o código recebido por e-mail. */
export function CodeStep({
  email,
  description,
  sentAt,
  pending,
  error,
  message,
  alternative,
  onVerify,
  onResend,
  onBack,
}: {
  email: string;
  description: string;
  /** Momento do último envio, para a contagem do reenvio. */
  sentAt: number;
  pending: boolean;
  error: string;
  message: string;
  alternative?: { href: string; label: string };
  /** Responde se o código foi aceito. */
  onVerify: (code: string) => Promise<boolean>;
  onResend: () => void;
  onBack: () => void;
}) {
  const t = useTranslations("AuthForm");
  const [code, setCode] = useState("");
  // continua ligado depois do código aceito, enquanto a próxima página abre
  const [checking, setChecking] = useState(false);
  const secondsLeft = useSecondsLeft(sentAt);
  const locked = pending || checking;

  async function verify(value: string) {
    if (locked) return;
    setChecking(true);
    if (await onVerify(value)) return;
    setChecking(false);
    if (value.length === CODE_LENGTH) setCode("");
  }

  return (
    <div className="text-center">
      <div className="flex items-center justify-between">
        <button
          type="button"
          disabled={locked}
          onClick={onBack}
          className={cn(
            "flex min-h-10 items-center gap-1.5 rounded-full bg-[#2b2238] pl-3 pr-4 text-sm font-semibold transition hover:bg-[#382c49] disabled:opacity-50",
            focusStyle,
          )}
        >
          <ChevronLeft aria-hidden="true" className="size-4" />
          {t("back")}
        </button>
        <Link
          href="/"
          aria-label={t("close")}
          className={cn(
            "grid size-10 place-items-center rounded-full border border-[#4d3b65] bg-[#2b2238] transition hover:bg-[#382c49]",
            focusStyle,
          )}
        >
          <X aria-hidden="true" className="size-4" />
        </Link>
      </div>

      <h1 className="mt-7 text-[28px] font-bold tracking-tight sm:text-[32px]">
        {t("enterTheCode")}
      </h1>
      <p className="mx-auto mt-2 max-w-[320px] text-balance text-sm leading-relaxed text-[#beb0d0]">
        {description}
      </p>

      <form
        className="mt-8 sm:mt-10"
        onSubmit={(event) => {
          event.preventDefault();
          void verify(code);
        }}
      >
        <InputOTP
          autoFocus
          name="code"
          aria-label={t("verificationCode")}
          aria-invalid={Boolean(error)}
          aria-describedby="code-status"
          autoComplete="one-time-code"
          inputMode="numeric"
          maxLength={CODE_LENGTH}
          pattern={REGEXP_ONLY_DIGITS}
          pasteTransformer={(text) => text.replace(/\D/g, "")}
          pushPasswordManagerStrategy="none"
          value={code}
          onChange={(value) => {
            if (!locked) setCode(value);
          }}
          onComplete={(value: string) => void verify(value)}
          containerClassName="mx-auto max-w-[336px]"
          render={({ slots }) => (
            <div
              className={cn(
                "grid w-full grid-cols-6",
                error && !code && "motion-safe:animate-code-shake",
              )}
            >
              {slots.map(({ char, isActive }, index) => (
                <div
                  key={index}
                  className={cn(
                    "relative grid h-14 place-items-center text-[32px] font-bold tabular-nums transition-colors",
                    checking && "text-violet-300 motion-safe:animate-pulse",
                  )}
                >
                  {char ? (
                    <span className="motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-50 motion-safe:duration-150">
                      {char}
                    </span>
                  ) : (
                    <Asterisk
                      aria-hidden="true"
                      className={cn(
                        "size-6 transition-colors",
                        isActive
                          ? "text-white"
                          : error && !code
                            ? "text-rose-400"
                            : "text-[#6b5c80]",
                      )}
                    />
                  )}
                  <span
                    aria-hidden="true"
                    className={cn(
                      "absolute bottom-0 h-0.5 w-6 rounded-full bg-violet-400 transition-opacity",
                      isActive && !checking ? "opacity-100" : "opacity-0",
                    )}
                  />
                </div>
              ))}
            </div>
          )}
        />
      </form>

      <div id="code-status" className="mt-4 min-h-5 text-sm">
        {error ? (
          <p role="alert" className="text-rose-300">
            {error}
          </p>
        ) : checking ? (
          <p
            role="status"
            className="flex items-center justify-center gap-2 text-violet-200"
          >
            <Loader2 aria-hidden="true" className="size-4 animate-spin" />
            {t("checkingCode")}
          </p>
        ) : (
          message && (
            <p role="status" className="text-violet-200">
              {message}
            </p>
          )
        )}
      </div>

      <button
        type="button"
        disabled={locked || secondsLeft > 0}
        onClick={onResend}
        className={cn(
          "mx-auto mt-2 flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-semibold tabular-nums text-violet-300 transition hover:text-violet-200 disabled:text-[#a99bbd]",
          focusStyle,
        )}
      >
        <RotateCcw aria-hidden="true" className="size-4" />
        {secondsLeft > 0
          ? t("resendCodeIn", {
              time: `0:${String(secondsLeft).padStart(2, "0")}`,
            })
          : t("resendCode")}
      </button>

      <div className="mx-auto mt-6 max-w-[336px] sm:mt-8">
        <div className={cn(rowStyle, "pr-1.5")}>
          <AtSign
            aria-hidden="true"
            className="size-[18px] shrink-0 text-[#a99bbd]"
          />
          <span className="w-0 flex-1 truncate" title={email}>
            {email}
          </span>
          <button
            type="button"
            disabled={locked}
            onClick={onBack}
            aria-label={t("editEmail")}
            className={cn(
              "min-h-10 shrink-0 rounded-lg px-2.5 transition hover:bg-[#382c49] disabled:opacity-50",
              focusStyle,
            )}
          >
            {t("edit")}
          </button>
        </div>
        {alternative && (
          <>
            <div className="my-3 flex items-center gap-3 text-sm text-[#a99bbd]">
              <span className="h-px flex-1 bg-[#3a2e4b]" />
              {t("or")}
              <span className="h-px flex-1 bg-[#3a2e4b]" />
            </div>
            <Link
              href={alternative.href}
              className={cn(
                rowStyle,
                "transition hover:bg-[#382c49]",
                focusStyle,
              )}
            >
              <KeyRound aria-hidden="true" className="size-[18px] shrink-0" />
              {/* o recuo repete a largura do ícone, para o texto ficar no centro */}
              <span className="flex-1 pr-[30px]">{alternative.label}</span>
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
