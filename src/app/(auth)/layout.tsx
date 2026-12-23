import { Logo } from "@/components/logo";
import type { ReactNode } from "react";

export default function AuthLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <main className="grid min-h-screen place-items-center bg-[#090e20] bg-[radial-gradient(ellipse_at_50%_0%,#33205a,transparent_60%)] px-5 py-10 text-[#f4efff]">
      <div className="w-full max-w-md">
        <div className="mb-6 flex justify-center">
          <Logo />
        </div>
        {children}
      </div>
    </main>
  );
}
