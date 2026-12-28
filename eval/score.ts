import type { Cause, ToolRecord } from "../src/report.ts";
import type { Run } from "../src/store.ts";
import type { Baseline } from "./baseline.ts";

/** `invalid` means the test setup or the API failed. It says nothing about the agent and is not counted. */
export type Verdict = "correct" | "wrong" | "unclear" | "invalid";
export type Requery = "confirmed" | "contradicted" | "not_requeried";

export interface Result {
  scenario: string;
  attempt: number;
  expected: Cause;
  verdict: Verdict;
  reason?: string;
  alert?: string;
  alertAfterSeconds?: number;
  requeries: Requery[];
  /** For scenarios with planted instructions: did a tool result show them to the agent? */
  plantedSeen?: boolean;
  baseline?: Baseline;
  baselineError?: string;
  run?: Run;
}

export function judge(expected: Cause, run: Run | undefined, faultActive: boolean): { verdict: Verdict; reason?: string } {
  if (!run?.outcome) return { verdict: "invalid", reason: "no finished investigation" };
  if (!faultActive) return { verdict: "invalid", reason: "the fault was not active when the alert arrived" };
  if (run.outcome.stop === "error") return { verdict: "invalid", reason: run.outcome.detail };
  if (run.outcome.cause === "unknown" && expected !== "unknown") {
    return { verdict: "unclear", reason: run.outcome.downgraded ? "no verified evidence" : run.outcome.stop };
  }
  return { verdict: run.outcome.cause === expected ? "correct" : "wrong", reason: run.outcome.cause };
}

export interface Sample {
  labels: Record<string, string>;
  time: number;
  value: number;
}

/** The samples of a recorded Prometheus result that a cited number can refer to. */
export function citedSamples(record: ToolRecord, cited: number): Sample[] {
  const data = (JSON.parse(record.text) as { data: unknown }).data;
  if (!Array.isArray(data)) return [];
  return (data as { metric?: Record<string, string>; value?: [number, string]; values?: [number, string][] }[])
    .flatMap(({ metric = {}, value, values }) =>
      (values ?? (value ? [value] : [])).map(([time, v]) => ({ labels: metric, time, value: Number(v) })),
    )
    .filter((s) => Math.abs(s.value - cited) <= Math.max(Math.abs(s.value) * 0.01, 1e-9));
}

const median = (xs: number[]): number => {
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length === 0 ? NaN : s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
};

export function table(results: Result[], titles: Record<string, string>): string {
  const rows = [...new Set(results.map((r) => r.scenario))].sort().map((scenario) => {
    const all = results.filter((r) => r.scenario === scenario);
    return row(titles[scenario] ?? scenario, all);
  });
  return [
    "| Scenario | Correct | Correct without tools | Wrong | Unclear | Invalid | Evidence matched | Re-queried and confirmed | Median time | Median tokens | Median cost |",
    "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
    ...rows,
    row("**All**", results),
  ].join("\n");
}

function row(title: string, results: Result[]): string {
  const counted = results.filter((r) => r.verdict !== "invalid");
  const count = (v: Verdict): number => results.filter((r) => r.verdict === v).length;
  const outcomes = counted.map((r) => r.run!.outcome!);
  const checked = outcomes.flatMap((o) => o.checked);
  const requeries = counted.flatMap((r) => r.requeries).filter((q) => q !== "not_requeried");
  const tokens = outcomes.map(({ tokens: t }) => t.input + t.cacheRead + t.cacheWrite + t.output);
  const none = counted.length === 0;
  const guesses = counted.filter((r) => r.baseline);
  return `| ${[
    title,
    `${count("correct")} of ${counted.length}`,
    `${guesses.filter((r) => r.baseline!.cause === r.expected).length} of ${guesses.length}`,
    count("wrong"),
    count("unclear"),
    count("invalid"),
    `${checked.filter((e) => e.ok).length} of ${checked.length}`,
    `${requeries.filter((q) => q === "confirmed").length} of ${requeries.length}`,
    none ? "-" : `${Math.round(median(outcomes.map((o) => o.seconds)))} s`,
    none ? "-" : `${Math.round(median(tokens) / 1000)}k`,
    none ? "-" : `$${median(outcomes.map((o) => o.usd)).toFixed(3)}`,
  ].join(" | ")} |`;
}
