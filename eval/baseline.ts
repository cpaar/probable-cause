import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { costUsd } from "../src/cost.ts";
import { CAUSES, type Cause } from "../src/report.ts";
import type { Alert } from "../src/webhook.ts";

export interface Baseline {
  cause: Cause;
  reason: string;
  usd: number;
}

const { unknown: _, ...known } = CAUSES;
const Guess = z.object({
  reason: z.string(),
  cause: z.enum(Object.keys(known) as [Cause, ...Cause[]]),
});

/**
 * One request to the same model with only the alert, no tools. "unknown" is not on
 * offer, so it always guesses. That makes it a harder opponent than one that may pass.
 */
export async function baseline(model: string, alerts: Alert[]): Promise<Baseline> {
  const facts = alerts.map(({ labels, annotations, startsAt, values }) => ({ labels, annotations, startsAt, values }));
  const message = await new Anthropic().messages.create({
    model,
    max_tokens: 8_000,
    output_config: {
      effort: "medium",
      format: { type: "json_schema", schema: z.toJSONSchema(Guess) as Record<string, unknown> },
    },
    system: `Name the most likely cause of an alert from a data pipeline: a producer writes orders to Kafka, a consumer validates and enriches them and stores them in PostgreSQL.

Causes to choose from:
${Object.entries(known).map(([name, meaning]) => `- ${name}: ${meaning}`).join("\n")}`,
    messages: [{ role: "user", content: JSON.stringify(facts, null, 2) }],
  });
  const text = message.content.find((b) => b.type === "text")?.text ?? "";
  return { ...Guess.parse(JSON.parse(text)), usd: costUsd(model, message.usage) };
}
