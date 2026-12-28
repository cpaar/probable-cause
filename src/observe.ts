import { metrics, SpanStatusCode, trace, type Attributes, type Span } from "@opentelemetry/api";
import type { Outcome } from "./store.ts";

export const tracer = trace.getTracer("probable-cause");

/** Runs `work` inside a span and marks the span as failed if it throws. */
export function spanned<T>(name: string, attributes: Attributes, work: (span: Span) => Promise<T>): Promise<T> {
  return tracer.startActiveSpan(name, { attributes }, async (span) => {
    try {
      return await work(span);
    } catch (err) {
      failed(span, err);
      throw err;
    } finally {
      span.end();
    }
  });
}

export function failed(span: Span, err: unknown): void {
  span.setAttribute("error.type", err instanceof Error ? err.name : "error");
  span.setStatus({ code: SpanStatusCode.ERROR, message: err instanceof Error ? err.message.slice(0, 200) : undefined });
}

const meter = metrics.getMeter("probable-cause");
const runs = meter.createCounter("triage.runs", { description: "Finished investigations." });
const duration = meter.createHistogram("triage.run.duration", {
  unit: "s", description: "Duration of an investigation.",
  advice: { explicitBucketBoundaries: [5, 10, 20, 30, 45, 60, 90, 120, 180, 300] },
});
const steps = meter.createCounter("triage.steps", { description: "Model replies." });
const cost = meter.createCounter("triage.cost", { unit: "USD", description: "Cost of model usage." });
const tokens = meter.createCounter("triage.tokens", { description: "Tokens by type." });
const toolCalls = meter.createCounter("triage.tool_calls", { description: "Tool calls by tool and result." });
const evidence = meter.createCounter("triage.evidence", { description: "Cited evidence by check result." });

export function recordOutcome(o: Outcome): void {
  const model = { model: o.model };
  runs.add(1, { ...model, stop: o.stop, cause: o.cause });
  duration.record(o.seconds, model);
  steps.add(o.steps, model);
  cost.add(o.usd, model);
  for (const [type, n] of Object.entries(o.tokens)) tokens.add(n, { ...model, type });
  for (const t of o.tools) toolCalls.add(1, { tool: t.tool, result: t.isError ? "error" : "ok" });
  for (const e of o.checked) evidence.add(1, { result: e.ok ? "matched" : "dropped" });
}
