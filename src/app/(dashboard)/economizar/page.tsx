import type { Metadata } from "next";

import SavingsFinder from "./_components/savings-finder";

// a primeira sincronização pode enviar até dois anos de cupons
export const maxDuration = 60;
export const metadata: Metadata = { title: "Economizar" };

export default function EconomizarPage() {
  return <SavingsFinder />;
}
