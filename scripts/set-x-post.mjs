#!/usr/bin/env node
// Sets the hand-written X post of an article (field `xPost`, not localized),
// which the CMS sends to X instead of its template when the article is first
// published. Write {url} where the link goes; otherwise it's appended.
// Usage: node set-x-post.mjs <documentId> <file.txt | "text">   [--clear]
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";

const env = await readFile(new URL("./.env", import.meta.url), "utf-8");
for (const line of env.split(/\r?\n/)) {
  const m = line.match(/^\s*([\w.-]+)\s*=\s*(.*)?\s*$/);
  if (m && process.env[m[1]] === undefined) process.env[m[1]] = (m[2] || "").replace(/^["']|["']$/g, "");
}
const { STRAPI_URL, STRAPI_API_TOKEN } = process.env;
const args = process.argv.slice(2);
const clear = args.includes("--clear");
const [documentId, input] = args.filter((a) => !a.startsWith("--"));
if (!documentId || (!input && !clear)) throw new Error('Usage: node set-x-post.mjs <documentId> <file.txt | "text"> [--clear]');
const text = clear ? null : existsSync(input) ? (await readFile(input, "utf-8")).trim() : input;

// Write to the draft only: publishing copies it over, and writing with
// status=published here would publish (and post) the article right now.
const res = await fetch(`${STRAPI_URL}/api/articles/${documentId}?locale=en&status=draft`, {
  method: "PUT",
  headers: { Authorization: `Bearer ${STRAPI_API_TOKEN}`, "Content-Type": "application/json" },
  body: JSON.stringify({ data: { xPost: text } }),
});
if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
console.log(clear ? "xPost cleared" : `xPost set (${text.length} chars):\n\n${text}`);
