import type { Client } from "@modelcontextprotocol/sdk/client/index.js";
import type { Config } from "./config.ts";
import { call } from "./mcp.ts";
import type { Checked, ToolRecord } from "./report.ts";
import type { Outcome, Run } from "./store.ts";

const STOPS: Record<Outcome["stop"], string> = {
  reported: "",
  no_report: "The agent ended without a report.",
  step_limit: "The investigation reached its step limit.",
  time_limit: "The investigation reached its time limit.",
  cost_limit: "The investigation reached its cost limit.",
  day_limit: "The daily budget is used up, so this alert was not investigated.",
  error: "The investigation failed.",
};

/**
 * Text from the model or from logs must not ping people, link anywhere, refer to
 * other issues or add markup, so everything GitHub would interpret is defused.
 */
export function plain(text: string): string {
  return text
    .replace(/\s+/g, " ")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/([\\`*_[\]|~])/g, "\\$1")
    .replace(/@/g, "@\u200b")
    .replace(/#(?=\d)/g, "#\u200b")
    .replace(/:\/\//g, ":\u200b//")
    .replace(/\bwww\./gi, "www\u200b.")
    .trim();
}

/** A code block whose fence is longer than any run of backticks inside it. */
function code(text: string): string {
  const longest = Math.max(2, ...[...text.matchAll(/`+/g)].map((m) => m[0].length));
  const fence = "`".repeat(longest + 1);
  return `${fence}\n${text}\n${fence}`;
}

export function exploreUrl(base: string, record: ToolRecord, startsAt: string): string | undefined {
  const isLoki = record.tool === "query_loki_logs";
  const expr = record.args[isLoki ? "logql" : "expr"];
  if ((!isLoki && record.tool !== "query_prometheus") || typeof expr !== "string") return undefined;
  const uid = isLoki ? "loki" : "prometheus";
  const panes = {
    a: {
      datasource: uid,
      queries: [{ refId: "A", expr, datasource: { type: uid, uid } }],
      range: { from: String(Date.parse(startsAt) - 15 * 60_000), to: String(Date.parse(record.at)) },
    },
  };
  const query = new URLSearchParams({ schemaVersion: "1", orgId: "1", panes: JSON.stringify(panes) });
  return `${base}/explore?${query}`;
}

function evidenceItem(e: Checked, records: ToolRecord[], base: string, startsAt: string): string {
  const record = records.find((r) => r.id === e.resultId)!;
  const url = exploreUrl(base, record, startsAt);
  const shown = [e.number !== undefined ? `value: ${e.number}` : "", e.quote ?? ""].filter(Boolean).join("\n");
  const query = record.args.expr ?? record.args.logql ?? JSON.stringify(record.args);
  return [
    `**${plain(e.statement)}**${e.supportsCause ? "" : " (context)"}`,
    code(`${record.tool}: ${String(query)}\n${shown}`),
    `Queried at ${record.at}${url ? ` · [Open in Grafana](${url})` : ""}`,
  ].join("\n\n");
}

export function renderIssue(config: Config, run: Run & { outcome: Outcome }): { title: string; body: string } {
  const { outcome, alerts } = run;
  const { report, checked, cause } = outcome;
  const names = [...new Set(alerts.map((a) => a.labels.alertname ?? "Alert"))].join(", ");
  const startsAt = alerts.map((a) => a.startsAt).sort()[0]!;
  const good = checked.filter((e) => e.ok);
  const dropped = checked.length - good.length;
  const out: string[] = [];

  out.push("## Assessment");
  if (cause === "unknown") {
    out.push("**Cause unclear.**");
    if (outcome.stop !== "reported") {
      out.push(`${STOPS[outcome.stop]}${outcome.detail ? ` (${plain(outcome.detail).slice(0, 300)})` : ""}`);
    }
    if (outcome.downgraded) {
      out.push(`The agent suggested \`${report!.cause}\`, but none of its supporting evidence could be verified.`);
    }
  } else {
    out.push(`**Most likely cause: \`${cause}\`** (confidence: ${report!.confidence})`);
  }
  if (report) {
    out.push(plain(report.explanation));
    out.push("_Only the items under Evidence were compared with the query results. All other text is the agent's own wording._");
  }

  out.push("## What is affected");
  out.push(
    [
      `- Alert: ${plain(names)}`,
      `- Firing since: ${startsAt}`,
      ...(report ? [`- Affected: ${plain(report.affected)}`, `- Problem began, according to the agent: ${plain(report.since)}`] : []),
    ].join("\n"),
  );

  if (report) {
    out.push("## Evidence");
    out.push(good.map((e) => evidenceItem(e, outcome.tools, config.GRAFANA_PUBLIC_URL, startsAt)).join("\n\n") || "None verified.");
    if (dropped > 0) out.push(`_${dropped} cited item(s) did not match the query results and were left out._`);
    out.push("## Rejected hypotheses");
    out.push(report.rejected.map((r) => `- **${plain(r.hypothesis)}**: ${plain(r.reason)}`).join("\n") || "None.");
    out.push("## Suggested next step");
    out.push(plain(report.nextStep));
  }

  out.push("---");
  out.push(
    `_Filed by probable-cause, an automated read-only triage agent. Check before acting. Run \`${run.id}\`, ` +
      `${outcome.model}, ${outcome.steps} steps, ${outcome.tools.length} tool calls, ` +
      `${outcome.seconds.toFixed(0)} s, $${outcome.usd.toFixed(4)}._`,
  );
  return { title: `[triage] ${plain(names)}: ${cause === "unknown" ? "cause unclear" : cause}`, body: out.join("\n\n") };
}

export async function fileIssue(config: Config, github: Client, run: Run & { outcome: Outcome }): Promise<string> {
  const [owner, repo] = config.GITHUB_SANDBOX_REPO.split("/");
  const result = await call(github, "issue_write", { method: "create", owner, repo, ...renderIssue(config, run) });
  if (result.isError) throw new Error(result.text);
  return result.text.match(/https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/issues\/\d+/)?.[0] ?? result.text.slice(0, 200);
}
