import { Logo } from "@/components/logo";
import type { ReactNode } from "react";

export default function AuthLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <main className="grid min-h-screen place-items-center bg-[#090711] bg-[radial-gradient(ellipse_at_50%_12%,#2a1847_0%,#130e22_38%,#090711_74%)] px-4 py-10 text-[#f7f3ff] sm:px-6">
      <div className="w-full max-w-[440px]">
        <div className="mb-7 flex justify-center [&_a]:gap-3 [&_img]:size-11 [&_span]:text-xl [&_span]:text-[#e5d6ff]">
          <Logo />
        </div>
        {children}
      </div>
    </main>
  );
}
