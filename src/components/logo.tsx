import { useTranslations } from "next-intl";
import Image from "next/image";
import Link from "next/link";

export function Logo({ compact = false }: { compact?: boolean }) {
  const t = useTranslations("Logo");
  return (
    <Link
      href="/"
      aria-label={t("home")}
      className="flex shrink-0 items-center gap-2 rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-500"
    >
      <Image
        src="/budget-tracker-brand.png"
        alt=""
        width={44}
        height={44}
        className="size-10 rounded-xl ring-1 ring-violet-400/40"
      />
      <span
        className={
          (compact ? "hidden min-[380px]:inline " : "") +
          "whitespace-nowrap bg-gradient-to-r from-violet-700 to-blue-700 bg-clip-text text-lg font-extrabold tracking-tight text-transparent dark:from-violet-300 dark:to-sky-300"
        }
      >
        Budget Tracker
      </span>
    </Link>
  );
}
