import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test from "node:test";

import { blockchainLink } from "./link";

test("convite assinado, com validade de uma hora", () => {
  const url = new URL(
    blockchainLink(
      "https://tracker.test",
      "chave",
      { id: "user-1", name: "João" },
      1_000_000,
    ),
  );
  assert.equal(url.origin + url.pathname, "https://tracker.test/ligar");
  const [payload, signature] = url.searchParams.get("t")!.split(".");
  assert.deepEqual(JSON.parse(Buffer.from(payload, "base64url").toString()), {
    sub: "user-1",
    name: "João",
    exp: 4600,
  });
  assert.equal(
    signature,
    createHmac("sha256", "chave")
      .update(`budget-link:${payload}`)
      .digest("base64url"),
  );
});
