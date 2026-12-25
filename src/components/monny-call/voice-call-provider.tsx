"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useTranslations } from "next-intl";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { creditsKey } from "@/hooks/use-credits";
import { refreshConversation } from "@/hooks/use-conversation";

import { useVoiceCall } from "./use-voice-call";

export const CHAT_PATH = "/assistente/conversa";

type VoiceCall = Omit<ReturnType<typeof useVoiceCall>, "start"> & {
  calling: boolean;
  /**
   * A conversa da chamada, até as últimas falas serem gravadas. Sem id
   * enquanto uma conversa nova não foi criada.
   */
  callIn: { conversationId?: string } | null;
  begin: (target: { conversationId?: string; assistantId?: string }) => void;
};

const VoiceCallContext = createContext<VoiceCall | null>(null);

export function useCall() {
  const call = useContext(VoiceCallContext);
  if (!call) throw new Error("useCall precisa do VoiceCallProvider");
  return call;
}

/** Faz o elemento seguir o volume das vozes, em `--level` e `--mic`. */
export function useCallMeter<T extends HTMLElement>() {
  const { addMeter } = useCall();
  const ref = useRef<T>(null);
  useEffect(
    () => (ref.current ? addMeter(ref.current) : undefined),
    [addMeter],
  );
  return ref;
}

/**
 * Guarda a chamada com o Monny. Fica no layout, acima das páginas, para ela
 * continuar quando a pessoa navega.
 */
export function VoiceCallProvider({ children }: { children: ReactNode }) {
  const t = useTranslations("Monny");
  const tErrors = useTranslations("AssistantErrors");
  const client = useQueryClient();
  const [callIn, setCallIn] = useState<VoiceCall["callIn"]>(null);
  const conversation = useRef<string>();

  const { start, ...call } = useVoiceCall({
    answerFailed: tErrors("couldntReachTheAssistantRightNow"),
    onStarted: (id) => {
      conversation.current = id;
      setCallIn({ conversationId: id });
    },
    onCredits: (value) => client.setQueryData(creditsKey, value),
    onProblem: (problem) => {
      if (problem.kind === "callEnded") toast.info(t("callEnded"));
      else
        toast.error(
          problem.kind === "server" ? problem.message : t(problem.kind),
        );
      if (!conversation.current) setCallIn(null);
    },
    onOver: async () => {
      await refreshConversation(client, conversation.current);
      setCallIn(null);
    },
  });

  const { status, turns, muted, startedAt, addMeter, stop, toggleMute } = call;
  const value = useMemo<VoiceCall>(
    () => ({
      status,
      turns,
      muted,
      startedAt,
      addMeter,
      stop,
      toggleMute,
      calling: status !== "off",
      callIn,
      begin: (target) => {
        conversation.current = undefined;
        setCallIn({ conversationId: target.conversationId });
        void start(target);
      },
    }),
    [
      status,
      turns,
      muted,
      startedAt,
      addMeter,
      stop,
      toggleMute,
      callIn,
      start,
    ],
  );

  return (
    <VoiceCallContext.Provider value={value}>
      {children}
    </VoiceCallContext.Provider>
  );
}
