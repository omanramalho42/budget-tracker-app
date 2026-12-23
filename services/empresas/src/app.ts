import { createHash, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { isValidCnpj } from "./cnpj.js";
import { db } from "./db.js";
import {
  addToCatalog,
  findInCatalog,
  getCompany,
  listCatalog,
  removeFromCatalog,
} from "./store.js";

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
const fail = (status: number, error: string) => json({ error }, status);

const digest = (value: string) => createHash("sha256").update(value).digest();

function authorized(request: Request) {
  const key = process.env.API_KEY;
  if (!key || key.length < 24)
    throw new Error("API_KEY ausente ou curta demais");
  const sent = request.headers.get("authorization") ?? "";
  return timingSafeEqual(digest(sent), digest(`Bearer ${key}`));
}

const userIdPattern = /^[A-Za-z0-9_-]{1,64}$/;
const addSchema = z.object({
  name: z.string().trim().min(1).max(250).optional(),
});

async function route(request: Request) {
  const path = new URL(request.url).pathname.replace(/\/+$/, "");
  if (path === "/health" && request.method === "GET") {
    await db().query("select 1");
    return json({ status: "ok" });
  }
  if (!authorized(request)) return fail(401, "unauthorized");

  const company = /^\/v1\/companies\/([^/]+)$/.exec(path);
  if (company) {
    if (request.method !== "GET") return fail(405, "method_not_allowed");
    if (!isValidCnpj(company[1])) return fail(400, "invalid_cnpj");
    const lookup = await getCompany(company[1]);
    if (lookup.status === "found") return json(lookup.company);
    return lookup.status === "not_found"
      ? fail(404, "not_found")
      : fail(502, "source_unavailable");
  }

  const catalog = /^\/v1\/users\/([^/]+)\/companies(?:\/([^/]+))?$/.exec(path);
  if (!catalog) return fail(404, "unknown_route");
  const [, userId, cnpj] = catalog;
  if (!userIdPattern.test(userId)) return fail(400, "invalid_user");
  if (!cnpj)
    return request.method === "GET"
      ? json(await listCatalog(userId))
      : fail(405, "method_not_allowed");
  if (!isValidCnpj(cnpj)) return fail(400, "invalid_cnpj");

  if (request.method === "GET") {
    const entry = await findInCatalog(userId, cnpj);
    return entry ? json(entry) : fail(404, "not_found");
  }
  if (request.method === "DELETE") {
    await removeFromCatalog(userId, cnpj);
    return new Response(null, { status: 204 });
  }
  if (request.method === "PUT") {
    const body = addSchema.safeParse(await request.json().catch(() => null));
    if (!body.success) return fail(400, "invalid_body");
    const saved = await findInCatalog(userId, cnpj);
    if (saved) return json(saved);
    const lookup = await getCompany(cnpj);
    const name =
      body.data.name ??
      (lookup.status === "found"
        ? lookup.company.name || lookup.company.legalName
        : null);
    if (!name)
      return lookup.status === "not_found"
        ? fail(404, "not_found")
        : fail(502, "source_unavailable");
    const created = await addToCatalog(userId, cnpj, name);
    return json(await findInCatalog(userId, cnpj), created ? 201 : 200);
  }
  return fail(405, "method_not_allowed");
}

export async function handle(request: Request) {
  try {
    return await route(request);
  } catch (error) {
    console.error("Falha ao atender a requisição", {
      message: error instanceof Error ? error.message : "unknown",
    });
    return fail(500, "internal_error");
  }
}
