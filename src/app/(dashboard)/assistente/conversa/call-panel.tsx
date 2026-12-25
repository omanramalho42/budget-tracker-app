"use client";

import { Mic, MicOff, PhoneOff } from "lucide-react";
import { useTranslations } from "next-intl";

import { CallStage } from "@/components/monny-call/call-stage";
import { CallTimer } from "@/components/monny-call/call-timer";
import type { CallStatus } from "@/components/monny-call/use-voice-call";
import { useCallMeter } from "@/components/monny-call/voice-call-provider";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { MessageList, type ChatMessage } from "./message-list";

export function CallPanel({
  status,
  muted,
  startedAt,
  messages,
  onMute,
  onEnd,
}: {
  status: CallStatus;
  muted: boolean;
  startedAt: number | null;
  messages: ChatMessage[];
  onMute: () => void;
  onEnd: () => void;
}) {
  const t = useTranslations("Monny");
  const meter = useCallMeter<HTMLDivElement>();
  const talking = messages.length > 0;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div
        ref={meter}
        className={cn(
          "relative flex shrink-0 flex-col items-center gap-3 px-4 pb-3 pt-2 text-center",
          !talking && "flex-1 justify-center",
        )}
      >
        <CallStage
          status={status}
          muted={muted}
          asking={!talking}
          className={cn(
            "mb-6 w-full transition-[max-width] duration-500",
            talking ? "max-w-[21rem] sm:max-w-md" : "max-w-xl",
          )}
        />
        <p className="flex items-center gap-2 rounded-full border bg-background/60 px-3 py-1.5 text-xs text-muted-foreground">
          <span
            aria-hidden
            className={cn("monny-bars", status === "listening" && "mic")}
          >
            <i />
            <i />
            <i />
            <i />
          </span>
          {t("aiVoice")}
          {startedAt && <CallTimer since={startedAt} />}
        </p>
      </div>
      {talking && <MessageList messages={messages} thinking={false} />}
      <div className="flex shrink-0 justify-center px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3">
        <div className="flex items-center gap-2 rounded-full border bg-card p-2 shadow-xl shadow-violet-500/10">
          <Button
            variant="secondary"
            size="icon"
            disabled={status === "connecting"}
            aria-pressed={muted}
            aria-label={muted ? t("unmute") : t("mute")}
            onClick={onMute}
            className={cn(
              "size-14 rounded-full",
              muted &&
                "bg-amber-500/20 text-amber-700 hover:bg-amber-500/30 dark:text-amber-300",
            )}
          >
            {muted ? (
              <MicOff aria-hidden className="size-6" />
            ) : (
              <Mic aria-hidden className="size-6" />
            )}
          </Button>
          <Button
            onClick={onEnd}
            className="h-14 gap-2 rounded-full bg-rose-600 px-6 text-base font-semibold text-white hover:bg-rose-700"
          >
            <PhoneOff aria-hidden className="size-5" />
            {t("endCall")}
          </Button>
        </div>
      </div>
    </div>
  );
}
