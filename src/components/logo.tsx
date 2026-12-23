import Image from "next/image";
import Link from "next/link";

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link
      href="/"
      aria-label="Budget Tracker, painel"
      className="flex shrink-0 items-center gap-2 rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
    >
      <Image
        src="/budget-tracker-brand.png"
        alt=""
        width={44}
        height={44}
        className="size-10 rounded-xl ring-1 ring-primary/40"
      />
      <span
        className={
          (compact ? "hidden min-[380px]:inline " : "") +
          "whitespace-nowrap text-lg font-extrabold tracking-tight text-foreground"
        }
      >
        Budget Tracker
      </span>
    </Link>
  );
}
