import { mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { alertKey, type Alert } from "./webhook.ts";
import type { Cause, Checked, Report, ToolRecord } from "./report.ts";

export type Stop = "reported" | "no_report" | "step_limit" | "time_limit" | "cost_limit" | "day_limit" | "error";

export interface Outcome {
  stop: Stop;
  detail?: string;
  model: string;
  steps: number;
  seconds: number;
  usd: number;
  tokens: { input: number; cacheRead: number; cacheWrite: number; output: number };
  tools: ToolRecord[];
  /** Why reports were sent back to the model, one entry per attempt. */
  rejections: string[];
  report?: Report;
  checked: Checked[];
  cause: Cause;
  downgraded: boolean;
}

export interface Run {
  id: string;
  receivedAt: string;
  alerts: Alert[];
  outcome?: Outcome;
  /** The issue text, kept here when filing is turned off. */
  issue?: { title: string; body: string };
  issueUrl?: string;
  issueError?: string;
}

/** One JSON file per run. They are the record the evaluation reads. */
export class Store {
  readonly #dir: string;
  readonly #runs = new Map<string, Run>();

  constructor(dataDir: string) {
    this.#dir = join(dataDir, "runs");
    mkdirSync(this.#dir, { recursive: true });
    for (const file of readdirSync(this.#dir).filter((f) => f.endsWith(".json"))) {
      const run = JSON.parse(readFileSync(join(this.#dir, file), "utf8")) as Run;
      this.#runs.set(run.id, run);
    }
  }

  save(run: Run): void {
    this.#runs.set(run.id, run);
    const file = join(this.#dir, `${run.id}.json`);
    writeFileSync(`${file}.tmp`, JSON.stringify(run, null, 2));
    renameSync(`${file}.tmp`, file);
  }

  knows(alert: Alert): boolean {
    const key = alertKey(alert);
    return [...this.#runs.values()].some((r) => r.alerts.some((a) => alertKey(a) === key));
  }

  /** Runs that were accepted but not investigated, for example after a restart. */
  unfinished(): Run[] {
    return [...this.#runs.values()].filter((r) => !r.outcome);
  }

  spentToday(now = new Date()): number {
    const day = now.toISOString().slice(0, 10);
    return [...this.#runs.values()]
      .filter((r) => r.receivedAt.startsWith(day))
      .reduce((sum, r) => sum + (r.outcome?.usd ?? 0), 0);
  }
}
