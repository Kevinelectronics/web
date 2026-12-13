#!/usr/bin/env node
// Lists your Buffer organizations and channels, to find BUFFER_X_CHANNEL_ID
// for the CMS (Render env). Reads BUFFER_API_KEY from scripts/.env.
// Usage: node buffer-channels.mjs
import { readFile } from "node:fs/promises";

const env = await readFile(new URL("./.env", import.meta.url), "utf-8");
for (const line of env.split(/\r?\n/)) {
  const m = line.match(/^\s*([\w.-]+)\s*=\s*(.*)?\s*$/);
  if (m && process.env[m[1]] === undefined) process.env[m[1]] = (m[2] || "").replace(/^["']|["']$/g, "");
}
const { BUFFER_API_KEY } = process.env;
if (!BUFFER_API_KEY) throw new Error("Add BUFFER_API_KEY=... to scripts/.env (Buffer → Settings → API)");

async function gql(query) {
  const res = await fetch("https://api.buffer.com", {
    method: "POST",
    headers: { Authorization: `Bearer ${BUFFER_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query }),
  });
  const body = await res.json();
  if (body.errors) throw new Error(JSON.stringify(body.errors));
  return body.data;
}

const { account } = await gql(`query { account { organizations { id name } } }`);
for (const org of account.organizations) {
  console.log(`Organization ${org.name} (${org.id})`);
  const { channels } = await gql(`query { channels(input: { organizationId: ${JSON.stringify(org.id)} }) { id name service isQueuePaused } }`);
  for (const c of channels) {
    console.log(`  ${c.service.padEnd(10)} ${c.name.padEnd(24)} ${c.id}${c.isQueuePaused ? "  (queue paused)" : ""}`);
  }
}
