interface Price {
  input: number;
  output: number;
  cacheRead: number;
}

/** USD per million tokens. A prompt above `longFrom` tokens is billed at the `long` price. */
export const PRICES: Record<string, Price & { long?: Price; longFrom?: number }> = {
  "claude-haiku-5-5": {
    input: 0.1, output: 0.5, cacheRead: 0.01,
    longFrom: 100_000, long: { input: 0.5, output: 2.5, cacheRead: 0.05 },
  },
  "claude-sonnet-5-6": { input: 2, output: 10, cacheRead: 0.1 },
  "claude-opus-5-6": { input: 4, output: 20, cacheRead: 0.2 },
};
const CACHE_WRITE_FACTOR = 1.25; // five-minute cache

export interface Usage {
  input_tokens: number;
  output_tokens: number;
  cache_creation_input_tokens?: number | null;
  cache_read_input_tokens?: number | null;
}

/** Cost of one request, from the usage the API reported for it. */
export function costUsd(model: string, usage: Usage): number {
  const listed = PRICES[model];
  if (!listed) throw new Error(`no price known for ${model}`);
  const written = usage.cache_creation_input_tokens ?? 0;
  const read = usage.cache_read_input_tokens ?? 0;
  const prompt = usage.input_tokens + written + read;
  const price = listed.long && prompt > (listed.longFrom ?? Infinity) ? listed.long : listed;
  return (
    (usage.input_tokens * price.input +
      written * price.input * CACHE_WRITE_FACTOR +
      read * price.cacheRead +
      usage.output_tokens * price.output) / 1e6
  );
}
