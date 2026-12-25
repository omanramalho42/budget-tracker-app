"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";

import { Monny } from "@/components/monny";
import type { MonnyMood } from "@/lib/monny-art";
import { cn } from "@/lib/utils";

import { MOOD, statusLabel } from "./status-style";
import type { CallStatus } from "./use-voice-call";

/** Onde o Monny fica em cada cena, para sobrar lugar para os objetos dela. */
const PLACE: Record<MonnyMood, string> = {
  idle: "left-[8%]",
  listening: "left-[1%]",
  thinking: "left-[8%]",
  speaking: "left-0",
  ready: "left-[18%]",
};

/** Ondas de som que seguem a voz do Monny ou, com `mic`, a da pessoa. */
function Wave({
  x,
  y,
  bars,
  height,
  mic,
}: {
  x: number;
  y: number;
  bars: number;
  height: number;
  mic?: boolean;
}) {
  return (
    <g className={cn("monny-wave", mic && "mic")}>
      {Array.from({ length: bars }, (_, index) => {
        // mais altas no meio, com variação para não parecer um desenho fixo
        const middle = 1 - Math.abs(index / (bars - 1) - 0.5) * 1.5;
        const tall = height * middle * (index % 2 ? 1 : 0.6);
        return (
          <rect
            key={index}
            x={x + index * 7}
            y={y - tall / 2}
            width={3.5}
            height={tall}
            rx={1.75}
            fill="url(#monny-wave)"
            style={{ animationDelay: `${(index % 5) * -170}ms` }}
          />
        );
      })}
    </g>
  );
}

const Spark = ({
  x,
  y,
  size,
  gold,
}: {
  x: number;
  y: number;
  size: number;
  gold?: boolean;
}) => (
  <path
    className="monny-spark"
    style={{ animationDelay: `${-(x % 9) * 230}ms` }}
    transform={`translate(${x} ${y}) scale(${size})`}
    fill={gold ? "#ffd76a" : "#7fe3ff"}
    d="M0-10Q1.5-1.5 10 0 1.5 1.5 0 10-1.5 1.5-10 0-1.5-1.5 0-10Z"
  />
);

/** Balão com três pontos, de quem está pensando. */
const Dots = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`}>
    <path
      d="M10 0h52a10 10 0 0 1 10 10v18a10 10 0 0 1-10 10h-2l1 10-14-10H10A10 10 0 0 1 0 28V10A10 10 0 0 1 10 0Z"
      fill="#3b2f78"
      stroke="#7fd4f5"
      strokeWidth="1.5"
    />
    {[20, 36, 52].map((dot, index) => (
      <circle
        key={dot}
        className="monny-dot"
        style={{ animationDelay: `${index * 180}ms` }}
        cx={dot}
        cy="19"
        r="4.5"
        fill="#c4b5fd"
      />
    ))}
  </g>
);

/** Os objetos de cada quadro, na mesma posição do storyboard (528 × 348). */
function Props({
  status,
  asking,
}: {
  status: CallStatus;
  /** Mostra um exemplo do que dizer. */
  asking: boolean;
}) {
  const t = useTranslations("Monny");
  const scenes: Partial<Record<MonnyMood, ReactNode>> = {
    listening: (
      <>
        {[10, 19, 28].map((radius, index) => (
          <path
            key={radius}
            className="monny-arc"
            style={{ animationDelay: `${index * 200}ms` }}
            d={`M${330 + radius * 0.5} ${158 - radius}A${radius} ${radius} 0 0 1 ${330 + radius} ${158 - radius * 0.1}`}
            fill="none"
            stroke="#8fc7ff"
            strokeWidth="3"
            strokeLinecap="round"
          />
        ))}
        {asking && (
          <g className="monny-pop">
            <path
              d="M350 62h146a12 12 0 0 1 12 12v36a12 12 0 0 1-12 12h-8l2 14-18-14H350a12 12 0 0 1-12-12V74a12 12 0 0 1 12-12Z"
              fill="#4a3d80"
              stroke="#8b7cc8"
              strokeWidth="1.5"
            />
            <text
              x="423"
              y="97"
              textAnchor="middle"
              fontSize="13.5"
              fill="#f1edff"
            >
              {t("stageAsk")}
            </text>
          </g>
        )}
        <Wave mic x={376} y={200} bars={18} height={78} />
        <g
          fill="none"
          stroke="#8f9bff"
          strokeWidth="4"
          strokeLinecap="round"
          transform="translate(436 270)"
        >
          <rect x="-9" y="-10" width="18" height="34" rx="9" fill="#7f8cf5" />
          <path d="M-17 12a17 17 0 0 0 34 0M0 30v11M-10 42h20" />
        </g>
        <Spark x={34} y={276} size={1} />
      </>
    ),
    thinking: (
      <>
        <Dots x={18} y={92} />
        <Dots x={438} y={140} />
        <g transform="translate(430 88)">
          <g className="monny-bulb">
            <circle r="40" fill="#ffd76a" opacity=".18" />
            <path
              d="M-22-4a22 22 0 1 1 36 17c-4 4-5 7-5 11H-9c0-4-1-7-5-11a22 22 0 0 1-8-17Z"
              fill="#ffe08a"
              stroke="#ffc94d"
              strokeWidth="2"
            />
            <path
              d="M-6 22-8 0l8 6 8-6-2 22"
              fill="none"
              stroke="#c98a1b"
              strokeWidth="2"
            />
            <path
              d="M-9 29H9M-7 35H7"
              stroke="#b9a7e6"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <path
              d="M0-36v-9M25-27l6-7M-25-27l-6-7M36-2h9M-36-2h-9"
              stroke="#ffd76a"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </g>
        </g>
        <g
          className="monny-circuit"
          fill="none"
          stroke="#5cc8ee"
          strokeWidth="3"
          strokeLinecap="round"
        >
          <path d="M18 240h28l14 14h34M22 272h22M54 272h30M40 288h38M22 304h14M46 304h26" />
          <path d="M512 226h-30l-18 20h-22M508 246h-22M510 262h-34M506 278h-14" />
        </g>
        <Spark x={92} y={62} size={0.9} />
        <Spark x={52} y={184} size={1.1} />
        <Spark x={476} y={312} size={1.1} />
      </>
    ),
    speaking: (
      <>
        <g className="monny-pop">
          <path
            d="M346 62h152a12 12 0 0 1 12 12v70a12 12 0 0 1-12 12H378l-20 18 3-18h-15a12 12 0 0 1-12-12V74a12 12 0 0 1 12-12Z"
            fill="#23406f"
            stroke="#6fdcf5"
            strokeWidth="2"
          />
          <Wave
            x={364}
            y={status === "answering" ? 95 : 109}
            bars={17}
            height={status === "answering" ? 40 : 60}
          />
          {status === "answering" && (
            <text
              x="422"
              y="141"
              textAnchor="middle"
              fontSize="17"
              fill="#eafaff"
            >
              {t("stageFound")}
            </text>
          )}
        </g>
        <path
          className="monny-arc"
          d="M340 198l16-10M343 212h18M340 226l14 8"
          stroke="#7fd4f5"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <Wave x={452} y={216} bars={8} height={34} />
        <Wave x={14} y={292} bars={7} height={30} />
      </>
    ),
    ready: (
      <>
        <g className="monny-pop">
          <path
            d="M34 82h152a12 12 0 0 1 12 12v84a12 12 0 0 1-12 12h-10l4 20-28-20H34a12 12 0 0 1-12-12V94a12 12 0 0 1 12-12Z"
            fill="#285a78"
            stroke="#6fdcf5"
            strokeWidth="2"
          />
          <circle cx="37" cy="95" r="3.5" fill="#ff6b6b" />
          <circle cx="49" cy="95" r="3.5" fill="#ffd76a" />
          <circle cx="61" cy="95" r="3.5" fill="#5fe08a" />
          <g strokeLinecap="round" fill="none">
            <path d="M66 120h62" stroke="#8fe9ff" strokeWidth="9" />
            <path
              d="M66 141h110M66 156h110M66 171h66"
              stroke="#a9d3e6"
              strokeWidth="5"
            />
            <path
              className="monny-check"
              pathLength="1"
              d="m36 120 6 7 11-14M150 170l6 7 12-14"
              stroke="#5fe08a"
              strokeWidth="4.5"
              strokeLinejoin="round"
            />
          </g>
        </g>
        <Spark gold x={216} y={70} size={1.5} />
        <Spark gold x={186} y={52} size={0.7} />
        <Spark gold x={128} y={232} size={1.2} />
        <Spark gold x={104} y={216} size={0.7} />
        <Spark x={184} y={92} size={1.1} />
      </>
    ),
  };
  const mood = MOOD[status];
  return (
    <svg
      key={mood}
      aria-hidden
      viewBox="0 0 528 348"
      className="monny-props absolute inset-0 size-full"
    >
      <defs>
        <linearGradient
          id="monny-wave"
          gradientUnits="userSpaceOnUse"
          x1="376"
          x2="500"
          y1="0"
          y2="0"
        >
          <stop stopColor="#e07be0" />
          <stop offset=".45" stopColor="#ffc46b" />
          <stop offset=".6" stopColor="#8fa2ff" />
          <stop offset="1" stopColor="#5fe0f0" />
        </linearGradient>
      </defs>
      {scenes[mood]}
    </svg>
  );
}

/** O palco da chamada: o Monny e, em volta dele, o que está acontecendo. */
export function CallStage({
  status,
  muted,
  asking,
  className,
}: {
  status: CallStatus;
  muted: boolean;
  asking: boolean;
  className?: string;
}) {
  const t = useTranslations("Monny");
  const mood = MOOD[status];
  // a pose anterior fica embaixo enquanto a nova aparece
  const [poses, setPoses] = useState<MonnyMood[]>([mood]);
  useEffect(() => {
    setPoses((shown) => [...shown.filter((pose) => pose !== mood), mood]);
    const timer = window.setTimeout(() => setPoses([mood]), 350);
    return () => window.clearTimeout(timer);
  }, [mood]);
  return (
    <div className={cn("relative", className)}>
      <div
        className={cn(
          "monny-stage relative aspect-[528/348] w-full overflow-hidden rounded-3xl border-2 border-[#7b62c9]/70",
          muted && "muted",
        )}
      >
        <Props status={status} asking={asking} />
        {poses.map((pose) => (
          <Monny
            key={pose}
            mood={pose}
            className={cn(
              "monny-pose absolute bottom-0 aspect-[440/300] w-[83.4%] transition-[left] duration-500",
              PLACE[mood],
            )}
          />
        ))}
      </div>
      <p
        aria-live="polite"
        className="absolute bottom-0 left-1/2 w-max max-w-[94%] -translate-x-1/2 translate-y-1/2 truncate rounded-xl border-2 border-[#7b62c9]/80 bg-[#33265f] px-4 py-1.5 text-base font-semibold text-white"
      >
        {t(statusLabel(status, muted))}
      </p>
    </div>
  );
}
