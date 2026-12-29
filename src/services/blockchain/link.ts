import { createHmac } from "node:crypto";

/**
 * Convite para ligar a conta do Budget à do Blockchain Tracker. Só prova de
 * quem é a conta: a pessoa ainda confirma a ligação do outro lado.
 */
export function blockchainLink(
  baseUrl: string,
  key: string,
  user: { id: string; name: string },
  now = Date.now(),
) {
  const payload = Buffer.from(
    JSON.stringify({
      sub: user.id,
      name: user.name.slice(0, 120),
      exp: Math.floor(now / 1000) + 3600,
    }),
  ).toString("base64url");
  const signature = createHmac("sha256", key)
    .update(`budget-link:${payload}`)
    .digest("base64url");
  const url = new URL("/ligar", baseUrl);
  url.searchParams.set("t", `${payload}.${signature}`);
  return url.toString();
}
