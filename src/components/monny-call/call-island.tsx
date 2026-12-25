"use client";

import { Mic, MicOff, PhoneOff } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { Monny } from "@/components/monny";
import { cn } from "@/lib/utils";

import { CallTimer } from "./call-timer";
import { MOOD, statusLabel } from "./status-style";
import { CHAT_PATH, useCall, useCallMeter } from "./voice-call-provider";

/** Cor do brilho em volta da cápsula. */
const GLOW = {
  off: "",
  connecting: "shadow-violet-500/30",
  listening: "shadow-cyan-400/40",
  thinking: "shadow-amber-300/40",
  speaking: "shadow-violet-500/60",
  answering: "shadow-violet-500/60",
  ready: "shadow-emerald-400/50",
};

/** A chamada com o Monny em segundo plano, no topo das outras telas. */
export function CallIsland() {
  const { calling } = useCall();
  if (usePathname() === CHAT_PATH || !calling) return null;
  return <Island />;
}

function Island() {
  const t = useTranslations("Monny");
  const { status, muted, startedAt, turns, callIn, stop, toggleMute } =
    useCall();
  const meter = useCallMeter<HTMLDivElement>();
  const last = turns.at(-1);
  const speaking = status === "speaking" || status === "answering";
  // o fim da fala, como em uma legenda
  const caption =
    speaking && last?.role === "assistant"
      ? last.content.trim().split(/\s+/).slice(-6).join(" ")
      : "";
  return (
    // ocupa altura própria para não cobrir o começo da página
    <div className="pointer-events-none sticky top-16 z-30 flex h-20 shrink-0 items-center justify-center px-3">
      <div
        ref={meter}
        role="region"
        aria-label={t("backgroundCall")}
        className={cn(
          "monny-island pointer-events-auto flex h-16 max-w-full items-center gap-1.5 rounded-full bg-black p-2 text-white shadow-[0_8px_32px_-4px] ring-1 ring-white/15 transition-[width,box-shadow] duration-500",
          caption ? "w-[26rem]" : "w-[21rem]",
          GLOW[status],
        )}
      >
        <Link
          href={
            callIn?.conversationId
              ? `${CHAT_PATH}?c=${callIn.conversationId}`
              : CHAT_PATH
          }
          aria-label={t("returnToCall")}
          title={t("returnToCall")}
          className="flex h-full min-w-0 flex-1 items-center gap-2.5 rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-400"
        >
          <span className="relative size-12 shrink-0 overflow-hidden rounded-full bg-gradient-to-br from-[#4a2a8a] to-[#1b1440]">
            <Monny
              mood={MOOD[status]}
              className="absolute left-1/2 top-[6%] w-[158%] -translate-x-1/2"
            />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold">
              {status === "listening" && !muted
                ? t("listeningShort")
                : t(statusLabel(status, muted))}
            </span>
            <span className="flex items-center gap-1.5 text-xs text-white/65">
              {startedAt && <CallTimer since={startedAt} />}
              {caption && <span className="truncate">{caption}</span>}
            </span>
          </span>
          <span aria-hidden className="hidden shrink-0 min-[400px]:block">
            <span className={cn("monny-bars", status === "listening" && "mic")}>
              <i />
              <i />
              <i />
              <i />
            </span>
          </span>
        </Link>
        <button
          type="button"
          disabled={status === "connecting"}
          aria-pressed={muted}
          aria-label={muted ? t("unmute") : t("mute")}
          onClick={toggleMute}
          className={cn(
            "grid size-11 shrink-0 place-items-center rounded-full transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-400 disabled:opacity-50",
            muted
              ? "bg-amber-400 text-black hover:bg-amber-300"
              : "bg-white/15 hover:bg-white/25",
          )}
        >
          {muted ? (
            <MicOff aria-hidden className="size-5" />
          ) : (
            <Mic aria-hidden className="size-5" />
          )}
        </button>
        <button
          type="button"
          aria-label={t("endCall")}
          onClick={stop}
          className="grid size-11 shrink-0 place-items-center rounded-full bg-rose-600 transition-colors hover:bg-rose-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-400"
        >
          <PhoneOff aria-hidden className="size-5" />
        </button>
      </div>
    </div>
  );
}
