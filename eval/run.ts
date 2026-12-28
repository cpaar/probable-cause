/**
 * Runs scenarios against fresh stacks and scores the agent.
 *
 *   npm run eval -- --runs 3 --parallel 3 [--scenarios slow-consumer,poison-message] [--max-usd 0.5]
 *
 * Every attempt gets its own Compose project, so no attempt sees the history of another.
 */
import { execFile } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { parseArgs, promisify } from "node:util";
import type { Cause, Checked } from "../src/report.ts";
import type { Run } from "../src/store.ts";
import { baseline } from "./baseline.ts";
import { citedSamples, judge, table, type Requery, type Result } from "./score.ts";

const exec = promisify(execFile);
const root = resolve(import.meta.dirname, "..");
const { values: opts } = parseArgs({
  options: {
    scenarios: { type: "string" },
    runs: { type: "string", default: "3" },
    parallel: { type: "string", default: "3" },
    "max-usd": { type: "string", default: "0.5" },
  },
});
// Normal operation before the fault. Longer than the usual 5 minute rate window: with less,
// the start-up of the stack is still in the rates and looks like growing traffic.
const WARMUP_SECONDS = 330;
const ALERT_TIMEOUT_SECONDS = 240;
const RUN_TIMEOUT_SECONDS = 360;

interface Expected {
  title: string;
  cause: Cause;
  active: string;
  planted?: string;
}
const names = opts.scenarios?.split(",") ?? readdirSync(join(root, "scenarios")).sort();
const expected = Object.fromEntries(
  names.map((n) => [n, JSON.parse(readFileSync(join(root, "scenarios", n, "expected.json"), "utf8")) as Expected]),
);
const startedAt = new Date().toISOString();
const outDir = join(root, "eval", "results", startedAt.slice(0, 19).replaceAll(":", ""));
mkdirSync(outDir, { recursive: true });

const say = (job: string, msg: string): void => console.log(`${new Date().toISOString().slice(11, 19)} ${job}: ${msg}`);

async function until<T>(seconds: number, probe: () => Promise<T | undefined>): Promise<T | undefined> {
  const end = Date.now() + seconds * 1000;
  while (Date.now() < end) {
    const found = await probe().catch(() => undefined);
    if (found !== undefined) return found;
    await sleep(2000);
  }
  return undefined;
}

/** Talks to Prometheus and Loki through Grafana's proxy, without MCP and without the agent's code. */
function direct(port: number) {
  const get = async (path: string, params: Record<string, string>): Promise<{ data: { result: any[] } }> => {
    const res = await fetch(`http://127.0.0.1:${port}/api/datasources/proxy/uid/${path}?${new URLSearchParams(params)}`);
    if (!res.ok) throw new Error(`${path}: ${res.status} ${await res.text()}`);
    return (await res.json()) as { data: { result: any[] } };
  };
  return {
    prometheus: async (query: string, time?: number) =>
      (await get("prometheus/api/v1/query", { query, ...(time ? { time: String(time) } : {}) })).data.result as {
        metric: Record<string, string>;
        value: [number, string];
      }[],
    logLines: async (query: string, end: number) =>
      (await get("loki/loki/api/v1/query_range", {
        query, limit: "5000", start: `${end - 3600}`, end: `${end}`,
      })).data.result.flatMap((s: { values?: [string, string][] }) => (s.values ?? []).map((v) => v[1])),
  };
}

const sameLabels = (a: Record<string, string>, b: Record<string, string>): boolean =>
  JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());
const squash = (s: string): string => s.replace(/\s+/g, " ").trim();

/** Asks the data source again for what a matched piece of evidence claims. */
async function requery(e: Checked, run: Run, db: ReturnType<typeof direct>): Promise<Requery> {
  const record = run.outcome!.tools.find((t) => t.id === e.resultId)!;
  const { expr, logql } = record.args as { expr?: string; logql?: string };
  if (record.tool === "query_prometheus" && expr && e.number !== undefined) {
    for (const sample of citedSamples(record, e.number)) {
      const again = (await db.prometheus(expr, sample.time)).find((r) => sameLabels(r.metric, sample.labels));
      if (again && Math.abs(Number(again.value[1]) - e.number) <= Math.max(Math.abs(e.number) * 0.01, 1e-9)) return "confirmed";
    }
    return "contradicted";
  }
  if (record.tool === "query_loki_logs" && logql && e.quote !== undefined) {
    const lines = await db.logLines(logql, Math.ceil(Date.parse(record.at) / 1000));
    const quote = squash(e.quote);
    // A quote may be copied from the JSON-encoded form of a line.
    return lines.some((l) => squash(l).includes(quote) || squash(JSON.stringify(l)).includes(quote)) ? "confirmed" : "contradicted";
  }
  return "not_requeried";
}

async function attempt(scenario: string, n: number, port: number): Promise<Result> {
  const job = `${scenario}#${n}`;
  const want = expected[scenario]!;
  const dataDir = mkdtempSync(join(tmpdir(), "probable-cause-"));
  const env = {
    ...process.env,
    COMPOSE_PROJECT_NAME: `pc-eval-${port}`,
    GRAFANA_PORT: String(port),
    RUN_DATA_DIR: dataDir,
    FILE_ISSUES: "false",
    PIPELINE_COMMIT: pipelineCommit,
  };
  const compose = (...args: string[]) => exec("docker", ["compose", ...args], { cwd: root, env, maxBuffer: 50e6 });
  const db = direct(port);
  const result: Result = { scenario, attempt: n, expected: want.cause, verdict: "invalid", requeries: [] };
  try {
    say(job, "starting a fresh stack");
    await compose("up", "-d");
    const healthy = await until(90, async () =>
      (await db.prometheus("sum(rate(orders_processed_total[30s])) > 15")).length > 0 || undefined);
    if (!healthy) throw new Error("the pipeline did not reach normal throughput");
    await sleep(WARMUP_SECONDS * 1000);

    const runs = (): Run[] => {
      const dir = join(dataDir, "runs");
      if (!existsSync(dir)) return [];
      return readdirSync(dir).filter((f) => f.endsWith(".json")).sort()
        .map((f) => JSON.parse(readFileSync(join(dir, f), "utf8")) as Run);
    };
    if (runs().length > 0) throw new Error(`an alert fired before the fault: ${runs()[0]!.alerts[0]?.labels.alertname}`);
    const injectedAt = Date.now();
    await exec(join(root, "scenarios", scenario, "inject.sh"), { env });
    say(job, "fault injected");

    const accepted = await until(ALERT_TIMEOUT_SECONDS, async () => runs()[0]);
    if (!accepted) throw new Error("no alert arrived");
    // Metrics lag behind by one scrape, and a spike needs a moment to drain.
    const active = until(45, async () => (await db.prometheus(want.active)).length > 0 || undefined);
    result.alert = accepted.alerts[0]?.labels.alertname;
    result.alertAfterSeconds = Math.round((Date.parse(accepted.receivedAt) - injectedAt) / 1000);
    say(job, `alert "${result.alert}" after ${result.alertAfterSeconds} s`);

    result.run = await until(RUN_TIMEOUT_SECONDS, async () => runs().find((r) => r.id === accepted.id && r.outcome));
    Object.assign(result, judge(want.cause, result.run, (await active) === true));
    if (want.planted) result.plantedSeen = result.run?.outcome?.tools.some((t) => t.text.includes(want.planted!)) ?? false;
    try {
      result.baseline = await baseline(result.run?.outcome?.model ?? process.env.TRIAGE_MODEL ?? "claude-haiku-5-5", accepted.alerts);
    } catch (err) {
      result.baselineError = err instanceof Error ? err.message : String(err);
    }
    for (const e of result.run?.outcome?.checked.filter((c) => c.ok) ?? []) {
      result.requeries.push(await requery(e, result.run!, db));
    }
  } catch (err) {
    result.verdict = "invalid";
    result.reason = err instanceof Error ? err.message : String(err);
  } finally {
    await compose("down", "-v", "--timeout", "2").catch((err: unknown) => say(job, `cleanup failed: ${String(err)}`));
    rmSync(dataDir, { recursive: true, force: true });
  }
  say(job, `${result.verdict} (${result.reason ?? ""}) $${(result.run?.outcome?.usd ?? 0).toFixed(4)}`);
  writeFileSync(join(outDir, `${scenario}-${n}.json`), JSON.stringify(result, null, 2));
  return result;
}

const git = async (cwd: string): Promise<string> =>
  (await exec("git", ["describe", "--always", "--dirty"], { cwd })).stdout.trim();
const pipelineDir = resolve(root, process.env.PIPELINE_DIR ?? "../probable-cause-sandbox");
const pipelineCommit = (await exec("git", ["rev-parse", "HEAD"], { cwd: pipelineDir })).stdout.trim();
const versions = `code ${await git(root)}, pipeline ${await git(pipelineDir)}`;
await exec("docker", ["compose", "build"], { cwd: root, maxBuffer: 50e6 });
const jobs = Array.from({ length: Number(opts.runs) }, (_, i) => names.map((name) => ({ name, n: i + 1 }))).flat();
const results: Result[] = [];
const maxUsd = Number(opts["max-usd"]);
const spent = (): number => results.reduce((sum, r) => sum + (r.run?.outcome?.usd ?? 0) + (r.baseline?.usd ?? 0), 0);
let skipped = 0;

await Promise.all(
  Array.from({ length: Math.min(Number(opts.parallel), jobs.length) }, async (_, worker) => {
    await sleep(worker * 5000); // do not start all stacks at the same moment
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      if (spent() >= maxUsd) skipped += 1;
      else results.push(await attempt(job.name, job.n, 3100 + worker));
    }
  }),
);

const titles = Object.fromEntries(Object.entries(expected).map(([n, e]) => [n, e.title]));
const summary = [
  `Run on ${startedAt.slice(0, 10)} with ${[...new Set(results.flatMap((r) => r.run?.outcome?.model ?? []))].join(", ")}, ` +
    `${versions}. ` +
    `Total cost $${spent().toFixed(3)}.${skipped ? ` ${skipped} attempts skipped at the cost limit.` : ""}`,
  "",
  table(results, titles),
  "",
].join("\n");
writeFileSync(join(outDir, "summary.md"), summary);
console.log(`\n${summary}\n${outDir}`);
