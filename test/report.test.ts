import assert from "node:assert/strict";
import { test } from "node:test";
import { checkEvidence, settle, type Evidence, type Report, type ToolRecord } from "../src/report.ts";

const record = (id: string, data: unknown, isError = false): ToolRecord => ({
  id, tool: "query_prometheus", args: {}, at: "2026-12-28T00:00:00Z", text: JSON.stringify(data), isError,
});
const records = [
  record("R1", { data: [{ metric: { partition: "7" }, value: [1798421228.3, "1520"] }] }),
  record("R2", { data: [{ timestamp: "1", line: '{"msg":"orders stored","avgEnrichMs":401}', labels: {} }] }),
  record("R3", { data: [{ value: [1, "5"] }] }, true),
  record("R4", { data: [{ metric: {}, values: [[1798421228, "0.25"], [1798421233, "0.5"]] }] }),
];
const cite = (e: Partial<Evidence>): Evidence => ({ resultId: "R1", supportsCause: true, statement: "s", ...e });
const ok = (e: Partial<Evidence>): boolean => checkEvidence([cite(e)], records)[0]!.ok;

test("accepts sample values and exact quotes", () => {
  assert.equal(ok({ number: 1520 }), true);
  assert.equal(ok({ resultId: "R4", number: 0.5 }), true);
  assert.equal(ok({ resultId: "R2", quote: '"avgEnrichMs":401' }), true);
});

test("rejects invented values, timestamps, labels and wrong results", () => {
  assert.equal(ok({ number: 1600 }), false);
  assert.equal(ok({ number: 1798421228.3 }), false);
  assert.equal(ok({ number: 7 }), false);
  assert.equal(ok({ resultId: "R4", number: 1520 }), false);
  assert.equal(ok({ resultId: "R9", number: 1520 }), false);
  assert.equal(ok({ resultId: "R3", number: 5 }), false);
  assert.equal(ok({ resultId: "R2", quote: "connection refused" }), false);
  assert.equal(ok({}), false);
});

test("a cause without verified support becomes unknown", () => {
  const report = { cause: "slow_processing" } as Report;
  const settled = (e: Partial<Evidence>) => settle(report, checkEvidence([cite(e)], records));
  assert.deepEqual(settled({ number: 1520 }), { cause: "slow_processing", downgraded: false });
  assert.deepEqual(settled({ number: 1 }), { cause: "unknown", downgraded: true });
  assert.deepEqual(settled({ number: 1520, supportsCause: false }), { cause: "unknown", downgraded: true });
});
