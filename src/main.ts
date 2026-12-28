import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { investigate } from "./agent.ts";
import { loadConfig } from "./config.ts";
import { fileIssue, renderIssue } from "./issue.ts";
import { connect } from "./mcp.ts";
import { recordOutcome, spanned } from "./observe.ts";
import { Store, type Outcome, type Run } from "./store.ts";
import { Notification, verifySignature } from "./webhook.ts";

const MAX_BODY_BYTES = 1_000_000;
const config = loadConfig();
const store = new Store(config.DATA_DIR);

const log = (msg: string, fields: object = {}): void =>
  console.log(JSON.stringify({ ts: new Date().toISOString(), msg, ...fields }));

async function look(run: Run): Promise<Outcome> {
  const spent = store.spentToday();
  if (spent >= config.MAX_DAY_USD) {
    return {
      stop: "day_limit", detail: `$${config.MAX_DAY_USD} per day`, model: config.TRIAGE_MODEL,
      steps: 0, seconds: 0, usd: 0, tokens: { input: 0, cacheRead: 0, cacheWrite: 0, output: 0 },
      tools: [], rejections: [], checked: [], cause: "unknown", downgraded: false,
    };
  }
  const grafana = await connect(config.MCP_GRAFANA_URL, config.MCP_GRAFANA_SERVER_TOKEN);
  const github = await connect(config.MCP_GITHUB_READ_URL, config.GITHUB_READ_TOKEN);
  try {
    return await investigate(config, { grafana, github }, run.alerts);
  } finally {
    await Promise.allSettled([grafana.close(), github.close()]);
  }
}

async function handle(run: Run): Promise<void> {
  log("investigating", { run: run.id });
  const outcome = await look(run);
  recordOutcome(outcome);
  run.outcome = outcome;
  store.save(run);
  const { stop, detail, cause, steps, seconds, usd } = outcome;
  log("investigated", { run: run.id, stop, detail, cause, steps, seconds, usd });

  if (!config.FILE_ISSUES) {
    store.save({ ...run, issue: renderIssue(config, { ...run, outcome }) });
    return;
  }
  const issues = await connect(config.MCP_GITHUB_ISSUES_URL, config.GITHUB_ISSUES_TOKEN);
  try {
    run.issueUrl = await fileIssue(config, issues, { ...run, outcome });
    log("issue filed", { run: run.id, url: run.issueUrl });
  } catch (err) {
    run.issueError = err instanceof Error ? err.message : String(err);
    log("issue failed", { run: run.id, error: run.issueError });
  } finally {
    store.save(run);
    await issues.close();
  }
}

// One investigation at a time: a storm of alerts queues up instead of multiplying cost.
let queue = Promise.resolve();
function enqueue(run: Run): void {
  queue = queue.then(() => spanned("triage alert", { "triage.run_id": run.id }, () => handle(run))).catch((err: unknown) => log("run failed", { run: run.id, error: String(err) }));
}

createServer(async (req, res) => {
  const reply = (status: number, text: string): void => void res.writeHead(status).end(text);
  if (req.method !== "POST" || req.url !== "/alerts") return reply(404, "not found");

  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) return reply(413, "too large");
    chunks.push(chunk);
  }
  const body = Buffer.concat(chunks).toString("utf8");
  const header = (name: string): string | undefined => req.headers[name]?.toString();
  const signature = header("x-grafana-alerting-signature");
  const timestamp = header("x-grafana-alerting-signature-timestamp");
  if (!verifySignature(config.WEBHOOK_HMAC_SECRET, body, signature, timestamp)) {
    log("rejected: bad signature");
    return reply(401, "bad signature");
  }

  let json: unknown;
  try {
    json = JSON.parse(body);
  } catch {
    return reply(400, "not JSON");
  }
  const notification = Notification.safeParse(json);
  if (!notification.success) {
    log("rejected: bad format", { error: notification.error.message });
    return reply(400, "bad format");
  }

  const fresh = notification.data.alerts.filter((a) => a.status === "firing" && !store.knows(a));
  if (fresh.length === 0) {
    log("nothing new", { alerts: notification.data.alerts.length });
    return reply(200, "nothing new");
  }
  // Alerts that Grafana grouped together are looked at together.
  const receivedAt = new Date().toISOString();
  const run: Run = { id: `${receivedAt.slice(0, 19).replace(/\D/g, "")}-${randomUUID().slice(0, 8)}`, receivedAt, alerts: fresh };
  store.save(run);
  enqueue(run);
  reply(202, run.id);
}).listen(8080, () => log("listening", { model: config.TRIAGE_MODEL }));

for (const run of store.unfinished()) enqueue(run);
