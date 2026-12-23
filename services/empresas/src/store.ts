import { fetchCompany, type Company, type Lookup } from "./brasilapi.js";
import { db } from "./db.js";

// cadastro de empresa muda pouco; depois disso, a próxima consulta atualiza
const FRESH_DAYS = 90;

const companyColumns = `c.cnpj, c.name, c.legal_name as "legalName", c.cnae,
  c.activity, c.city, c.state`;

/** Do banco, se for recente. Senão consulta a BrasilAPI e guarda. */
export async function getCompany(cnpj: string): Promise<Lookup> {
  const { rows } = await db().query<Company & { fresh: boolean }>(
    `select ${companyColumns},
       c.fetched_at > now() - make_interval(days => $2) as fresh
     from companies c where c.cnpj = $1`,
    [cnpj, FRESH_DAYS],
  );
  let saved: Company | undefined;
  if (rows[0]) {
    const { fresh, ...company } = rows[0];
    if (fresh) return { status: "found", company };
    saved = company;
  }
  const lookup = await fetchCompany(cnpj);
  if (lookup.status !== "found")
    // dado antigo é melhor que nenhum
    return saved ? { status: "found", company: saved } : lookup;
  const { company } = lookup;
  await db().query(
    `insert into companies (cnpj, name, legal_name, cnae, activity, city, state)
     values ($1, $2, $3, $4, $5, $6, $7)
     on conflict (cnpj) do update set
       name = excluded.name, legal_name = excluded.legal_name,
       cnae = excluded.cnae, activity = excluded.activity,
       city = excluded.city, state = excluded.state, fetched_at = now()`,
    [
      cnpj,
      company.name,
      company.legalName,
      company.cnae,
      company.activity,
      company.city,
      company.state,
    ],
  );
  return lookup;
}

export type CatalogEntry = Omit<Company, "name" | "legalName"> & {
  name: string;
  legalName: string | null;
};

const catalogQuery = `select k.cnpj, k.name, c.legal_name as "legalName",
    c.cnae, c.activity, c.city, c.state
  from catalog k left join companies c using (cnpj)
  where k.user_id = $1`;

export async function listCatalog(userId: string) {
  const { rows } = await db().query<CatalogEntry>(
    `${catalogQuery} order by lower(k.name), k.cnpj`,
    [userId],
  );
  return rows;
}

export async function findInCatalog(userId: string, cnpj: string) {
  const { rows } = await db().query<CatalogEntry>(
    `${catalogQuery} and k.cnpj = $2`,
    [userId, cnpj],
  );
  return rows[0] ?? null;
}

/** Não troca o nome de quem já está no catálogo. Devolve se criou. */
export async function addToCatalog(userId: string, cnpj: string, name: string) {
  const { rowCount } = await db().query(
    `insert into catalog (user_id, cnpj, name) values ($1, $2, $3)
     on conflict do nothing`,
    [userId, cnpj, name],
  );
  return rowCount === 1;
}

export async function removeFromCatalog(userId: string, cnpj: string) {
  await db().query("delete from catalog where user_id = $1 and cnpj = $2", [
    userId,
    cnpj,
  ]);
}
