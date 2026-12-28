import assert from "node:assert/strict";
import { test } from "node:test";
import { costUsd } from "../src/cost.ts";

test("adds up input, cache and output at their own prices", () => {
  const usage = { input_tokens: 10_000, cache_creation_input_tokens: 20_000, cache_read_input_tokens: 50_000, output_tokens: 2_000 };
  // 0.001 + 0.0025 + 0.0005 + 0.001
  assert.ok(Math.abs(costUsd("claude-haiku-5-5", usage) - 0.005) < 1e-9);
});

test("uses the long-prompt price when the whole prompt exceeds the threshold", () => {
  const usage = { input_tokens: 60_000, cache_read_input_tokens: 50_000, output_tokens: 0 };
  assert.ok(Math.abs(costUsd("claude-haiku-5-5", usage) - (0.03 + 0.0025)) < 1e-9);
});
