import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

const MAX_AGE_SECONDS = 300;

/** Grafana signs "<timestamp>:<body>" with HMAC-SHA256 and sends the hex digest. */
export function verifySignature(
  secret: string,
  body: string,
  signature: string | undefined,
  timestamp: string | undefined,
  now = Date.now(),
): boolean {
  if (!signature || !timestamp || !/^\d+$/.test(timestamp)) return false;
  if (Math.abs(now / 1000 - Number(timestamp)) > MAX_AGE_SECONDS) return false;
  const expected = createHmac("sha256", secret).update(`${timestamp}:${body}`).digest();
  const actual = Buffer.from(signature, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export const Alert = z.object({
  status: z.enum(["firing", "resolved"]),
  labels: z.record(z.string(), z.string()),
  annotations: z.record(z.string(), z.string()).default({}),
  startsAt: z.iso.datetime({ offset: true }),
  values: z.record(z.string(), z.number()).nullish(),
  fingerprint: z.string().min(1),
  generatorURL: z.string().default(""),
});
export type Alert = z.infer<typeof Alert>;

export const Notification = z.object({ alerts: z.array(Alert).min(1) });

/** The same firing of the same alert keeps its key across repeated notifications. */
export const alertKey = (a: Alert): string => `${a.fingerprint}@${a.startsAt}`;
