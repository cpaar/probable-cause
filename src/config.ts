import { z } from "zod";
import { PRICES } from "./cost.ts";

const Env = z.object({
  ANTHROPIC_API_KEY: z.string().default(""),
  WEBHOOK_HMAC_SECRET: z.string().min(16),
  MCP_GRAFANA_SERVER_TOKEN: z.string().min(16),
  GITHUB_SANDBOX_REPO: z.string().regex(/^[\w.-]+\/[\w.-]+$/),
  GITHUB_READ_TOKEN: z.string().min(1),
  GITHUB_ISSUES_TOKEN: z.string().min(1),
  TRIAGE_MODEL: z.string().refine((m) => m in PRICES, "no price known for this model, so its cost cannot be limited"),
  MAX_STEPS: z.coerce.number().int().positive(),
  MAX_RUN_SECONDS: z.coerce.number().positive(),
  MAX_RUN_USD: z.coerce.number().positive(),
  MAX_DAY_USD: z.coerce.number().positive(),
  FILE_ISSUES: z.stringbool(),
  DATA_DIR: z.string().default("/data"),
  GRAFANA_PUBLIC_URL: z.string().default("http://localhost:3000"),
  MCP_GRAFANA_URL: z.string().default("http://mcp-grafana:8000/mcp"),
  MCP_GITHUB_READ_URL: z.string().default("http://mcp-github-read:8082/"),
  MCP_GITHUB_ISSUES_URL: z.string().default("http://mcp-github-issues:8082/"),
});

export type Config = z.infer<typeof Env>;
export const loadConfig = (): Config => Env.parse(process.env);
