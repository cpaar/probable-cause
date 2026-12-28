import assert from "node:assert/strict";
import { test } from "node:test";
import { citedSamples, judge, table, type Result } from "../eval/score.ts";
import type { Cause, ToolRecord } from "../src/report.ts";
import type { Outcome, Run } from "../src/store.ts";

const run = (cause: Cause, over: Partial<Outcome> = {}): Run => ({
  id: "x", receivedAt: "", alerts: [],
  outcome: {
    stop: "reported", model: "m", steps: 1, seconds: 10, usd: 0.01, tools: [], rejections: [], checked: [], cause, downgraded: false,
    tokens: { input: 1000, cacheRead: 0, cacheWrite: 0, output: 0 }, ...over,
  },
});

test("tells wrong, unclear and invalid apart", () => {
  const verdict = (r: Run | undefined, active = true) => judge("poison_message", r, active).verdict;
  assert.equal(verdict(run("poison_message")), "correct");
  assert.equal(verdict(run("breaking_change")), "wrong");
  assert.equal(verdict(run("unknown")), "unclear");
  assert.equal(verdict(run("unknown", { stop: "cost_limit" })), "unclear");
  assert.equal(verdict(run("unknown", { stop: "error" })), "invalid");
  assert.equal(verdict(run("poison_message"), false), "invalid");
  assert.equal(verdict(undefined), "invalid");
});

test("invalid attempts are shown but not counted in the rate", () => {
  const result = (verdict: Result["verdict"], r?: Run): Result =>
    ({ scenario: "s", attempt: 1, expected: "poison_message", verdict, requeries: [], run: r });
  const out = table([result("correct", run("poison_message")), result("invalid")], { s: "S" });
  assert.match(out, /\| S \| 1 of 1 \| 0 of 0 \| 0 \| 0 \| 1 \|/);
});

test("finds the sample a cited number refers to", () => {
  const text = JSON.stringify({ data: [{ metric: { p: "1" }, values: [[100, "5"], [130, "401"]] }] });
  assert.deepEqual(citedSamples({ text } as ToolRecord, 401), [{ labels: { p: "1" }, time: 130, value: 401 }]);
});
