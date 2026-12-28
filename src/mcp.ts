import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

export async function connect(url: string, token?: string): Promise<Client> {
  const client = new Client({ name: "probable-cause", version: "0.1.0" });
  const headers: Record<string, string> = token ? { authorization: `Bearer ${token}` } : {};
  await client.connect(new StreamableHTTPClientTransport(new URL(url), { requestInit: { headers } }));
  return client;
}

export async function call(
  client: Client,
  name: string,
  args: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<{ text: string; isError: boolean }> {
  const result = await client.callTool({ name, arguments: args }, undefined, { signal });
  const content = result.content as { type: string; text?: string }[];
  return {
    text: content.map((c) => c.text ?? `[${c.type} omitted]`).join("\n"),
    isError: result.isError === true,
  };
}
