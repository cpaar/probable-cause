import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { after, test } from "node:test";
import type { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { investigate } from "../src/agent.ts";
import type { Config } from "../src/config.ts";
import type { Alert } from "../src/webhook.ts";

// A stand-in for the Claude API that plays back scripted replies.
type Block = { type: "tool_use"; id: string; name: string; input: unknown } | { type: "text"; text: string };
let script: Block[][] = [];
let requests: { messages: unknown[]; tools: { name: string }[] }[] = [];
const server = createServer(async (req, res) => {
  let body = "";
  for await (const chunk of req) body += chunk;
  requests.push(JSON.parse(body));
  const content = script.shift() ?? [{ type: "text", text: "done" }];
  res.setHeader("content-type", "application/json");
  res.end(JSON.stringify({
    id: "msg_1", type: "message", role: "assistant", model: "claude-haiku-5-5", content,
    stop_reason: content.some((b) => b.type === "tool_use") ? "tool_use" : "end_turn",
    usage: { input_tokens: 1_000, output_tokens: 100 },
  }));
});
await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
after(() => server.close());

const calls: { name: string; arguments: Record<string, unknown> }[] = [];
const fake = (names: string[], text: string): Client =>
  ({
    listTools: async () => ({ tools: names.map((name) => ({ name, inputSchema: { type: "object" } })) }),
    callTool: async (params: (typeof calls)[number]) => {
      calls.push(params);
      return { content: [{ type: "text", text }] };
    },
  }) as unknown as Client;
const systems = {
  grafana: fake(
    ["query_prometheus", "list_prometheus_metric_names", "list_prometheus_label_values", "query_loki_logs",
      "list_loki_label_names", "list_loki_label_values", "alerting_rules_read", "update_dashboard"],
    JSON.stringify({ data: [{ metric: {}, value: [1, "1520"] }] }),
  ),
  github: fake(["list_commits", "get_commit"], "[]"),
};
const config = {
  ANTHROPIC_API_KEY: "test", TRIAGE_MODEL: "claude-haiku-5-5", GITHUB_SANDBOX_REPO: "me/sandbox",
  MAX_STEPS: 4, MAX_RUN_SECONDS: 20, MAX_RUN_USD: 1,
} as Config;
const alerts = [{ labels: { alertname: "Lag" }, annotations: {}, startsAt: "2026-12-28T00:00:00Z" }] as unknown as Alert[];
const report = (number: number) => ({
  cause: "slow_processing", confidence: "high", affected: "x", since: "x", explanation: "x", rejected: [], nextStep: "x",
  evidence: [{ resultId: "R1", supportsCause: true, statement: "lag", number }],
});
const use = (name: string, input: unknown): Block[] => [{ type: "tool_use", id: `t${Math.random()}`, name, input }];
const run = (replies: Block[][], overrides: Partial<Config> = {}) => {
  script = replies;
  requests = [];
  calls.length = 0;
  return investigate({ ...config, ...overrides }, systems, alerts);
};

test("collects results, checks the evidence and stops at the report", async () => {
  const out = await run([use("query_prometheus", { expr: "lag" }), use("submit_report", report(1520))]);
  assert.deepEqual([out.stop, out.cause, out.steps, out.checked[0]?.ok], ["reported", "slow_processing", 2, true]);
  assert.match(JSON.stringify(requests[1]), /\[R1\]/);
});

test("an invented value costs the report its cause", async () => {
  const out = await run([use("query_prometheus", { expr: "lag" }), use("submit_report", report(9))]);
  assert.deepEqual([out.cause, out.downgraded], ["unknown", true]);
});

test("the model never sees tools outside the allowlist and cannot leave the repository", async () => {
  await run([use("list_commits", { owner: "someone", repo: "else" })]);
  assert.equal(requests[0]!.tools.some((t) => t.name === "update_dashboard"), false);
  assert.deepEqual(calls[0]!.arguments, { owner: "me", repo: "sandbox" });
});

test("a malformed report is sent back once more", async () => {
  const out = await run([use("submit_report", { cause: "gremlins" }), use("submit_report", { ...report(1), cause: "unknown" })]);
  assert.deepEqual([out.stop, out.steps, out.rejections.length], ["reported", 2, 1]);
  assert.match(JSON.stringify(requests[1]), /Report rejected/);
});

test("stops at the step, cost and time limits, and after one reminder", async () => {
  const query = () => use("query_prometheus", { expr: "lag" });
  assert.equal((await run([query(), query(), query(), query(), query()])).stop, "step_limit");
  assert.equal((await run([query(), query()], { MAX_RUN_USD: 0.0001 })).stop, "cost_limit");
  assert.equal((await run([query()], { MAX_RUN_SECONDS: 0.001 })).stop, "time_limit");
  const silent = await run([]);
  assert.deepEqual([silent.stop, silent.steps], ["no_report", 2]);
});
