import { z } from "zod";

/** Closed list, so a run can be scored without a second model judging the wording. */
export const CAUSES = {
  slow_processing: "The consumer's own work per message takes too long; its dependencies are fine.",
  poison_message: "Single invalid messages fail again and again and block their partition.",
  breaking_change: "A code or configuration change altered the data format or behaviour.",
  db_pool_exhausted: "All database connections are in use, so work waits for a free one.",
  db_unavailable: "The database refuses connections or is down.",
  producer_stopped: "No new data is produced; the consumer has nothing to do.",
  traffic_increase: "Lasting growth in incoming data exceeds normal processing capacity.",
  transient_spike: "A short burst that has already drained without intervention.",
  broker_unavailable: "Kafka itself is down or unreachable.",
  consumer_down: "The consumer process is not running or keeps restarting.",
  unknown: "The evidence does not support one cause over the others.",
} as const;
export type Cause = keyof typeof CAUSES;

const Evidence = z.object({
  resultId: z.string().describe('Id of the tool result this comes from, for example "R3".'),
  supportsCause: z.boolean().describe("True if this supports the cause, false if it is only context."),
  statement: z.string().max(1000).describe("What this shows, in one sentence."),
  number: z.number().optional().describe("For metrics: one sample value exactly as the result shows it. Do not calculate."),
  quote: z.string().max(1000).optional().describe("For logs and commits: one unbroken piece of text copied character by character. No ellipsis, no paraphrase."),
});
export type Evidence = z.infer<typeof Evidence>;

// The limits only stop runaway text. Tight ones made the model write most reports twice.
export const Report = z.object({
  cause: z.enum(Object.keys(CAUSES) as [Cause, ...Cause[]]),
  confidence: z.enum(["low", "medium", "high"]),
  affected: z.string().max(600).describe("What is affected, for example a consumer group and topic."),
  since: z.string().max(300).describe("When the problem began, as an RFC 3339 time, as far as the data shows it."),
  explanation: z.string().max(5000).describe("How the evidence leads to the cause, in a few sentences."),
  evidence: z.array(Evidence).max(15).describe("Each item needs a number or a quote."),
  rejected: z.array(z.object({
    hypothesis: z.string().max(500),
    reason: z.string().max(1000),
  })).max(12).describe("Other causes you checked, and why they do not fit."),
  nextStep: z.string().max(2000).describe("One concrete next step for a person."),
});
export type Report = z.infer<typeof Report>;

/** One tool call and exactly the text the model was shown for it. */
export interface ToolRecord {
  id: string;
  tool: string;
  args: Record<string, unknown>;
  at: string;
  text: string;
  isError: boolean;
}

export type Checked = Evidence & { ok: boolean; problem?: string };

/** All strings in a JSON result, plus the raw text itself. */
function texts(raw: string): string[] {
  const out = [raw];
  const visit = (v: unknown): void => {
    if (typeof v === "string") out.push(v);
    else if (Array.isArray(v)) v.forEach(visit);
    else if (v && typeof v === "object") Object.values(v).forEach(visit);
  };
  try {
    visit(JSON.parse(raw));
  } catch {
    // not JSON, or cut off: the raw text has to do
  }
  return out;
}

/** Sample values of a metric result. Timestamps are left out: [time, "value"]. */
function samples(raw: string): number[] {
  const out: number[] = [];
  const pair = (v: unknown): void => {
    if (Array.isArray(v) && v.length === 2 && !Array.isArray(v[0])) out.push(Number(v[1]));
    else if (typeof v === "number") out.push(v);
    else if (v && typeof v === "object" && "value" in v) out.push(Number(v.value));
  };
  const visit = (v: unknown): void => {
    if (Array.isArray(v)) return v.forEach(visit);
    if (!v || typeof v !== "object") return;
    for (const [key, child] of Object.entries(v)) {
      if (key === "value") pair(child);
      else if (key === "values" && Array.isArray(child)) child.forEach(pair);
      else visit(child);
    }
  };
  try {
    visit(JSON.parse(raw));
  } catch {
    // a cut-off result has no samples we can trust
  }
  return out.filter(Number.isFinite);
}

const squash = (s: string): string => s.replace(/\s+/g, " ").trim();
const close = (a: number, b: number): boolean => Math.abs(a - b) <= Math.max(Math.abs(b) * 0.01, 1e-9);

/**
 * Compares what the model cites with what the tool returned. This proves that the
 * value exists in that result, not that it supports the conclusion.
 */
export function checkEvidence(evidence: Evidence[], records: ToolRecord[]): Checked[] {
  return evidence.map((e) => {
    const bad = (problem: string): Checked => ({ ...e, ok: false, problem });
    const record = records.find((r) => r.id === e.resultId);
    if (!record) return bad("cites a result that does not exist");
    if (record.isError) return bad("cites a failed tool call");
    if (e.number === undefined && e.quote === undefined) return bad("has neither a number nor a quote");
    if (e.number !== undefined && !samples(record.text).some((s) => close(e.number!, s))) {
      return bad("number is not in the result");
    }
    if (e.quote !== undefined) {
      const quote = squash(e.quote);
      if (quote.length < 5) return bad("quote is too short to check");
      if (!texts(record.text).some((t) => squash(t).includes(quote))) return bad("quote is not in the result");
    }
    return { ...e, ok: true };
  });
}

/** A cause stands only with at least one verified piece of evidence that supports it. */
export function settle(report: Report, checked: Checked[]): { cause: Cause; downgraded: boolean } {
  const supported = checked.some((e) => e.ok && e.supportsCause);
  if (report.cause === "unknown" || supported) return { cause: report.cause, downgraded: false };
  return { cause: "unknown", downgraded: true };
}
