import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { readFile } from "node:fs/promises";
import { handle } from "../src/app.js";
import { db } from "../src/db.js";

// Usa o banco de TEST_DATABASE_URL e apaga os dados dele. A BrasilAPI é simulada.
const url = process.env.TEST_DATABASE_URL;
const options = { skip: url ? false : "defina TEST_DATABASE_URL" };
const key = "chave-de-teste-com-mais-de-24-letras";
const cnpj = "11222333000181";

let status = 200;
let calls = 0;
globalThis.fetch = async () => {
  calls++;
  return status === 200
    ? Response.json({
        razao_social: "LOJA EXEMPLO LTDA",
        nome_fantasia: "",
        cnae_fiscal: 111301,
        cnae_fiscal_descricao: "Cultivo de arroz",
        municipio: "FORTALEZA",
        uf: "CE",
        qsa: [{ nome_socio: "Pessoa" }],
      })
    : new Response(null, { status });
};

const call = async (
  path: string,
  method = "GET",
  body?: object,
  token = key,
) => {
  const response = await handle(
    new Request(`http://x${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}` },
      ...(body && { body: JSON.stringify(body) }),
    }),
  );
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null };
};

if (url) {
  process.env.DATABASE_URL = url;
  process.env.API_KEY = key;
  before(async () => {
    const sql = await readFile(new URL("../schema.sql", import.meta.url));
    await db().query(String(sql));
  });
  beforeEach(async () => {
    await db().query("truncate companies, catalog");
    status = 200;
    calls = 0;
  });
  after(() => db().end());
}

test("exige a chave", options, async () => {
  const path = `/v1/companies/${cnpj}`;
  assert.equal((await call(path, "GET", undefined, "errada")).status, 401);
  assert.equal(calls, 0);
});

test("consulta uma vez e depois responde do banco", options, async () => {
  const first = await call(`/v1/companies/${cnpj}`);
  assert.equal(first.body.cnae, "0111301");
  assert.ok(!("qsa" in first.body));
  assert.deepEqual((await call(`/v1/companies/${cnpj}`)).body, first.body);
  assert.equal(calls, 1);
});

test("usa o dado antigo se a atualização falhar", options, async () => {
  await call(`/v1/companies/${cnpj}`);
  await db().query(
    "update companies set fetched_at = now() - interval '1 year'",
  );
  status = 503;
  assert.equal((await call(`/v1/companies/${cnpj}`)).status, 200);
  assert.equal(calls, 2);
});

test(
  "distingue CNPJ inválido, inexistente e fonte fora do ar",
  options,
  async () => {
    assert.equal((await call("/v1/companies/11222333000182")).status, 400);
    status = 404;
    assert.equal((await call(`/v1/companies/${cnpj}`)).status, 404);
    status = 503;
    assert.equal((await call(`/v1/companies/${cnpj}`)).status, 502);
  },
);

test("separa o catálogo de cada usuário", options, async () => {
  const path = `/v1/users/a/companies/${cnpj}`;
  assert.equal((await call(path, "PUT", { name: "Loja" })).status, 201);
  assert.equal((await call(path, "PUT", { name: "Outro" })).status, 200);
  const list = (await call("/v1/users/a/companies")).body;
  assert.deepEqual(
    list.map((c: { name: string; city: string }) => [c.name, c.city]),
    [["Loja", "FORTALEZA"]],
  );
  assert.deepEqual((await call("/v1/users/b/companies")).body, []);
  assert.equal((await call(path.replace("/a/", "/b/"), "DELETE")).status, 204);
  assert.equal((await call(path)).status, 200);
  assert.equal((await call(path, "DELETE")).status, 204);
  assert.equal((await call(path)).status, 404);
});

test(
  "cadastra pelo nome lido mesmo com a fonte fora do ar",
  options,
  async () => {
    status = 503;
    const path = `/v1/users/a/companies/${cnpj}`;
    assert.equal((await call(path, "PUT", {})).status, 502);
    assert.equal((await call(path, "PUT", { name: "Loja" })).status, 201);
    assert.equal((await call(path)).body.legalName, null);
  },
);
