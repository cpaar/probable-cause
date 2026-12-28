// Creates the Viewer service account the agent reads Grafana with, once.
import { chmod, readFile, writeFile } from "node:fs/promises";

const file = "/token/grafana";
const auth = `Basic ${btoa(`admin:${process.env.GRAFANA_ADMIN_PASSWORD}`)}`;

async function api(path, authorization, body) {
  const res = await fetch(`http://grafana:3000/api${path}`, {
    method: body ? "POST" : "GET",
    headers: { authorization, "content-type": "application/json" },
    body: body && JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${path}: ${res.status} ${await res.text()}`);
  return res.json();
}

const existing = await readFile(file, "utf8").catch(() => "");
const works = existing && (await api("/datasources", `Bearer ${existing}`).then(() => true, () => false));
if (!works) {
  const name = `triage-agent-${Date.now()}`;
  const account = await api("/serviceaccounts", auth, { name, role: "Viewer" });
  const { key } = await api(`/serviceaccounts/${account.id}/tokens`, auth, { name });
  await writeFile(file, key);
  await chmod(file, 0o444); // read by the non-root user of the mcp-grafana container
  console.log(`created Viewer service account ${name}`);
}
