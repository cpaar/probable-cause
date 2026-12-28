import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { test } from "node:test";
import { verifySignature } from "../src/webhook.ts";

const secret = "a-shared-secret-for-tests";
const now = 1_800_000_000_000;
const ts = String(now / 1000);
const sign = (body: string, time = ts): string => createHmac("sha256", secret).update(`${time}:${body}`).digest("hex");

test("accepts a fresh, correctly signed body", () => {
  assert.equal(verifySignature(secret, "{}", sign("{}"), ts, now), true);
});

test("rejects a changed body, a missing or malformed signature, and an old one", () => {
  assert.equal(verifySignature(secret, "{ }", sign("{}"), ts, now), false);
  assert.equal(verifySignature(secret, "{}", undefined, ts, now), false);
  assert.equal(verifySignature(secret, "{}", "nonsense", ts, now), false);
  const old = String(now / 1000 - 301);
  assert.equal(verifySignature(secret, "{}", sign("{}", old), old, now), false);
});
