import type { MonnyMood } from "@/lib/monny-art";

import type { CallStatus } from "./use-voice-call";

export const MOOD: Record<CallStatus, MonnyMood> = {
  off: "idle",
  connecting: "idle",
  listening: "listening",
  thinking: "thinking",
  speaking: "speaking",
  answering: "speaking",
  ready: "ready",
};

const LABEL = {
  off: "connecting",
  connecting: "connecting",
  listening: "listening",
  thinking: "thinkingLive",
  speaking: "speaking",
  answering: "speaking",
  ready: "answerReady",
} as const;

/** Texto do estado da chamada, em `Monny` nas mensagens. */
export const statusLabel = (status: CallStatus, muted: boolean) =>
  muted && status === "listening" ? "muted" : LABEL[status];
