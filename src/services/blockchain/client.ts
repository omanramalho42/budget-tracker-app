import "server-only";

import { z } from "zod";

// Acesso ao budget-blockchain-tracker. A chave abre o resumo de todos os
// usuários: este módulo só pode rodar no servidor.

export const blockchainEnabled = () =>
  Boolean(process.env.BLOCKCHAIN_API_URL && process.env.BLOCKCHAIN_API_KEY);

const summarySchema = z.object({
  linked: z.boolean(),
  investedUsd: z.number().nullish(),
  totalUsd: z.number().nullish(),
});

/** Totais em dólar digital, ou null se não ligou as contas ou sem resposta. */
export async function blockchainSummary(userId: string) {
  try {
    const response = await fetch(
      new URL(
        `/api/v1/summary/${encodeURIComponent(userId)}`,
        process.env.BLOCKCHAIN_API_URL,
      ),
      {
        headers: { Authorization: `Bearer ${process.env.BLOCKCHAIN_API_KEY}` },
        signal: AbortSignal.timeout(8_000),
        cache: "no-store",
      },
    );
    if (!response.ok) throw new Error(`Respondeu ${response.status}`);
    const { linked, investedUsd, totalUsd } = summarySchema.parse(
      await response.json(),
    );
    return linked && investedUsd != null && totalUsd != null
      ? { investedUsd, totalUsd }
      : null;
  } catch (error) {
    console.error("Blockchain Tracker fora do ar:", error);
    return null;
  }
}
