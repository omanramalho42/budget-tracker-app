"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { OpenAILiveWebRTC } from "openai/live/webrtc";

import type { VoiceStart } from "@/lib/assistant/api";
import { liveStatus, type LiveStatus } from "@/lib/assistant/call-status";
import { PING_SECONDS } from "@/lib/assistant/config";
import type { Credits } from "@/lib/assistant/credits";
import {
  appendDelta,
  splitForSpeech,
  type Turn,
} from "@/lib/assistant/transcript";

export type CallStatus = "off" | "connecting" | LiveStatus;

export type CallProblem =
  | { kind: "microphoneBlocked" | "noMicrophone" | "callFailed" | "callEnded" }
  | { kind: "server"; message: string };

class ServerError extends Error {}

async function post<T>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new ServerError(data?.error ?? "");
  return data;
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Mede o volume de um som, de 0 a 1. `level` cai aos poucos, para animar. */
function volumeMeter(context: AudioContext, stream: MediaStream) {
  const analyser = context.createAnalyser();
  analyser.fftSize = 512;
  context.createMediaStreamSource(stream).connect(analyser);
  const samples = new Uint8Array(analyser.fftSize);
  let level = 0;
  return () => {
    analyser.getByteTimeDomainData(samples);
    let sum = 0;
    samples.forEach((sample) => (sum += ((sample - 128) / 128) ** 2));
    const volume = Math.min(1, Math.sqrt(sum / samples.length) * 5);
    level = Math.max(volume, level * 0.85);
    return { volume, level };
  };
}

/** Tudo de uma chamada, para encerrar de uma vez. */
type Call = {
  id?: string;
  connection: OpenAILiveWebRTC;
  microphone: MediaStream;
  audio: HTMLAudioElement;
  context: AudioContext;
  turns: Turn[];
  /** Quantas falas já foram para o servidor. */
  sent: number;
  lastHeardAt: number;
  delegation?: string;
  /** Quando a última resposta foi entregue para ele falar. */
  answeredAt?: number;
  /** Um envio por vez, para as falas serem gravadas na ordem. */
  queue: Promise<unknown>;
  timers: number[];
  frame: number;
  over: boolean;
};

/**
 * Conversa por voz. O navegador fala direto com a OpenAI por WebRTC; quando a
 * voz precisa de uma resposta sobre finanças, ela é pedida ao nosso servidor.
 */
export function useVoiceCall({
  onStarted,
  onCredits,
  onProblem,
  onOver,
  answerFailed,
}: {
  onStarted: (conversationId: string) => void;
  onCredits: (credits: Credits) => void;
  onProblem: (problem: CallProblem) => void;
  /** Depois que as últimas falas foram gravadas. */
  onOver: () => void;
  /** Dito em voz alta quando a resposta falha sem explicação. */
  answerFailed: string;
}) {
  const [status, setStatus] = useState<CallStatus>("off");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [muted, setMuted] = useState(false);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const meters = useRef(new Set<HTMLElement>());
  const current = useRef<Call>();
  const starting = useRef(false);
  const mounted = useRef(false);
  const handlers = useRef({
    onStarted,
    onCredits,
    onProblem,
    onOver,
    answerFailed,
  });
  handlers.current = { onStarted, onCredits, onProblem, onOver, answerFailed };

  const showLevel = (voice: number, microphone: number) =>
    meters.current.forEach(({ style }) => {
      style.setProperty("--level", voice.toFixed(3));
      style.setProperty("--mic", microphone.toFixed(3));
    });

  /**
   * Passa a escrever no elemento `--level`, o volume da voz do Monny, e
   * `--mic`, o de quem fala com ele. Devolve como parar.
   */
  const addMeter = useCallback((element: HTMLElement) => {
    const { current: elements } = meters;
    elements.add(element);
    return () => {
      elements.delete(element);
    };
  }, []);

  /** Tira da fila as falas que ainda não foram gravadas. */
  const takeTurns = (call: Call, includeLast: boolean) => {
    const until = includeLast ? call.turns.length : call.turns.length - 1;
    const pending = call.turns.slice(call.sent, Math.max(call.sent, until));
    call.sent += pending.length;
    return pending
      .map(({ role, content }) => ({
        role,
        content: content.trim().slice(0, 4000),
      }))
      .filter(({ content }) => content)
      .slice(-60);
  };

  const finish = useCallback((call: Call, problem?: CallProblem) => {
    if (call.over) return;
    call.over = true;
    if (current.current === call) current.current = undefined;
    call.timers.forEach((timer) => window.clearInterval(timer));
    cancelAnimationFrame(call.frame);
    try {
      call.connection.send({ type: "session.close" });
    } catch {
      // a conexão já caiu; o servidor encerra a sessão
    }
    call.microphone.getTracks().forEach((track) => track.stop());
    call.connection.close();
    call.audio.srcObject = null;
    void call.context.close();
    showLevel(0, 0);
    setStatus("off");
    setMuted(false);
    setStartedAt(null);
    if (problem) handlers.current.onProblem(problem);
    if (!call.id) return;
    const url = `/api/assistant/voice/${call.id}/sync`;
    const body = { turns: takeTurns(call, true), end: true };
    call.queue = call.queue
      .then(() => post<{ credits: Credits }>(url, body))
      .then(({ credits }) => handlers.current.onCredits(credits))
      .catch(() => {})
      .finally(() => handlers.current.onOver());
  }, []);

  const respond = useCallback(
    async (call: Call, delegationId: string) => {
      call.delegation = delegationId;
      call.answeredAt = undefined;
      setStatus("thinking");
      // a transcrição chega um pouco depois do pedido
      for (let tries = 0; tries < 10; tries++) {
        const heard = call.turns
          .slice(call.sent)
          .some(({ role }) => role === "user");
        if (heard && Date.now() - call.lastHeardAt > 350) break;
        await wait(200);
      }
      if (call.over) return;
      const turns = takeTurns(call, true);
      const request = call.queue.then(() =>
        post<{ text: string }>(`/api/assistant/voice/${call.id}/answer`, {
          turns,
        }),
      );
      call.queue = request.catch(() => {});
      const content = await request.then(
        ({ text }) => text,
        (error) =>
          (error instanceof ServerError && error.message) ||
          handlers.current.answerFailed,
      );
      // a pessoa já perguntou outra coisa ou desligou
      if (call.over || call.delegation !== delegationId) return;
      call.delegation = undefined;
      call.answeredAt = performance.now();
      try {
        for (const part of splitForSpeech(content)) {
          call.connection.send({
            type: "session.commentary.append",
            delegation_id: delegationId,
            content: part,
          });
        }
      } catch {
        finish(call, { kind: "callEnded" });
      }
    },
    [finish],
  );

  const start = useCallback(
    async (target: { conversationId?: string; assistantId?: string }) => {
      if (!mounted.current || current.current || starting.current) return;
      starting.current = true;
      setTurns([]);
      setStatus("connecting");
      // criado antes de qualquer espera: o iPhone só libera o som no toque
      const context = new AudioContext();
      const audio = new Audio();
      audio.autoplay = true;

      let microphone: MediaStream;
      try {
        if (!navigator.mediaDevices)
          throw new DOMException("", "NotFoundError");
        microphone = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true },
        });
      } catch (error) {
        starting.current = false;
        void context.close();
        setStatus("off");
        const name = error instanceof DOMException ? error.name : "";
        handlers.current.onProblem({
          kind:
            name === "NotAllowedError"
              ? "microphoneBlocked"
              : name === "NotFoundError"
                ? "noMicrophone"
                : "callFailed",
        });
        return;
      }
      // saiu da conversa enquanto o microfone abria: não pode ficar ligado
      if (!mounted.current) {
        starting.current = false;
        microphone.getTracks().forEach((track) => track.stop());
        void context.close();
        return;
      }

      const connection = new OpenAILiveWebRTC();
      const call: Call = {
        connection,
        microphone,
        audio,
        context,
        turns: [],
        sent: 0,
        lastHeardAt: 0,
        queue: Promise.resolve(),
        timers: [],
        frame: 0,
        over: false,
      };
      current.current = call;
      starting.current = false;

      const { peerConnection } = connection;
      microphone
        .getAudioTracks()
        .forEach((track) => peerConnection.addTrack(track, microphone));
      peerConnection.addEventListener("track", ({ streams, track }) => {
        const stream = streams[0] ?? new MediaStream([track]);
        audio.srcObject = stream;
        void audio.play().catch(() => {});
        void context.resume().catch(() => {});
        const voice = volumeMeter(context, stream);
        const speaker = volumeMeter(context, microphone);
        let loudAt = 0;
        const draw = () => {
          const { volume, level } = voice();
          showLevel(level, speaker().level);
          const now = performance.now();
          if (volume > 0.06) loudAt = now;
          const next = liveStatus({
            now,
            loudAt,
            answeredAt: call.answeredAt,
            waiting: Boolean(call.delegation),
          });
          // a resposta já foi dita; o que vier depois é conversa
          if (next === "listening") call.answeredAt = undefined;
          setStatus((previous) =>
            previous === "connecting" || previous === "off" ? previous : next,
          );
          call.frame = requestAnimationFrame(draw);
        };
        cancelAnimationFrame(call.frame);
        call.frame = requestAnimationFrame(draw);
      });

      const hear = (role: Turn["role"], delta: string) => {
        if (role === "user") call.lastHeardAt = Date.now();
        call.turns = appendDelta(call.turns, role, delta, call.sent);
        setTurns(call.turns);
      };
      connection.on("session.input_transcript.delta", ({ delta }) =>
        hear("user", delta),
      );
      connection.on("session.output_transcript.delta", ({ delta }) =>
        hear("assistant", delta),
      );
      connection.on("session.delegation.created", ({ delegation }) => {
        if (delegation.id) void respond(call, delegation.id);
      });
      connection.on("session.closed", () =>
        finish(call, { kind: "callEnded" }),
      );
      connection.on("error", ({ error }) =>
        console.error("Erro na sessão de voz.", error),
      );
      connection.onConnectionEvent((event) => {
        if (event.type === "closed" && call.id)
          finish(call, { kind: "callEnded" });
      });

      let refusal: string | undefined;
      try {
        await connection.connect({
          exchangeSdp: async (sdp) => {
            try {
              const started = await post<VoiceStart>("/api/assistant/voice", {
                ...target,
                sdp,
              });
              call.id = started.callId;
              // desligou enquanto chamava: a sessão recém-aberta precisa fechar
              if (call.over) {
                await post(`/api/assistant/voice/${call.id}/sync`, {
                  turns: [],
                  end: true,
                });
                throw new Error("Chamada cancelada");
              }
              handlers.current.onStarted(started.conversationId);
              return started.sdp;
            } catch (error) {
              if (error instanceof ServerError) refusal = error.message;
              throw error;
            }
          },
        });
      } catch {
        finish(
          call,
          refusal
            ? { kind: "server", message: refusal }
            : { kind: "callFailed" },
        );
        return;
      }
      if (call.over) return;
      setStatus("listening");
      setStartedAt(Date.now());

      const sync = () => {
        const body = { turns: takeTurns(call, false), end: false };
        call.queue = call.queue
          .then(() =>
            post<{ active: boolean; credits: Credits }>(
              `/api/assistant/voice/${call.id}/sync`,
              body,
            ),
          )
          .then(({ active, credits }) => {
            handlers.current.onCredits(credits);
            if (!active) finish(call, { kind: "callEnded" });
          })
          // sem rede por um instante: o próximo aviso tenta de novo
          .catch(() => {});
      };
      sync();
      call.timers.push(window.setInterval(sync, PING_SECONDS * 1000));
    },
    [finish, respond],
  );

  const stop = useCallback(() => {
    if (current.current) finish(current.current);
  }, [finish]);

  const toggleMute = useCallback(() => {
    const track = current.current?.microphone.getAudioTracks()[0];
    if (!track) return;
    track.enabled = !track.enabled;
    setMuted(!track.enabled);
  }, []);

  useEffect(() => {
    mounted.current = true;
    // ao fechar a página não dá tempo de esperar um fetch
    const leave = () => {
      const call = current.current;
      if (!call?.id) return;
      navigator.sendBeacon(
        `/api/assistant/voice/${call.id}/sync`,
        new Blob(
          [JSON.stringify({ turns: takeTurns(call, true), end: true })],
          { type: "application/json" },
        ),
      );
    };
    window.addEventListener("pagehide", leave);
    return () => {
      mounted.current = false;
      window.removeEventListener("pagehide", leave);
      if (current.current) finish(current.current);
    };
  }, [finish]);

  return { status, turns, muted, startedAt, addMeter, start, stop, toggleMute };
}
