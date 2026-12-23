import { z } from "zod";

export type Company = {
  cnpj: string;
  name: string | null;
  legalName: string;
  cnae: string | null;
  activity: string | null;
  city: string | null;
  state: string | null;
};

export type Lookup =
  | { status: "found"; company: Company }
  | { status: "not_found" }
  | { status: "unavailable" };

const text = z
  .string()
  .trim()
  .max(250)
  .transform((value) => value || null)
  .nullish()
  .catch(null);

// A resposta também traz sócios e contatos. Só o que está aqui é aproveitado.
const responseSchema = z.object({
  razao_social: z.string().trim().min(1).max(250),
  nome_fantasia: text,
  cnae_fiscal: z.coerce.number().int().positive().nullish().catch(null),
  cnae_fiscal_descricao: text,
  municipio: text,
  uf: text,
});

/** Dados públicos da empresa na BrasilAPI (gratuita, sem chave). */
export async function fetchCompany(cnpj: string): Promise<Lookup> {
  try {
    const response = await fetch(
      `https://brasilapi.com.br/api/cnpj/v1/${cnpj}`,
      {
        // sem se identificar, o fetch do Node é recusado com 403
        headers: {
          "User-Agent": "cnpj-lookup/1.0",
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(6_000),
      },
    );
    if (!response.ok) {
      await response.body?.cancel();
      if (response.status === 404) return { status: "not_found" };
      console.warn("Consulta de CNPJ recusada", { status: response.status });
      return { status: "unavailable" };
    }
    const data = responseSchema.parse(await response.json());
    return {
      status: "found",
      company: {
        cnpj,
        name: data.nome_fantasia ?? null,
        legalName: data.razao_social,
        // vem como número, sem o zero à esquerda
        cnae: data.cnae_fiscal
          ? String(data.cnae_fiscal).padStart(7, "0")
          : null,
        activity: data.cnae_fiscal_descricao ?? null,
        city: data.municipio ?? null,
        state: data.uf ?? null,
      },
    };
  } catch (error) {
    console.warn("Falha na consulta de CNPJ", {
      name: error instanceof Error ? error.name : "unknown",
    });
    return { status: "unavailable" };
  }
}
