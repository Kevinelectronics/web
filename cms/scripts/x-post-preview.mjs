#!/usr/bin/env node
// Preview the X post the CMS would send for published articles, without
// sending anything. Uses the same compose.ts as the CMS hook.
// Usage (from cms/): node scripts/x-post-preview.mjs [slug ...]   (default: last 5)
//   --buffer-draft  also save each post as a draft in Buffer (needs
//                   BUFFER_API_KEY and BUFFER_X_CHANNEL_ID); it is not
//                   published until you publish the draft in Buffer.
// Reads STRAPI_URL, STRAPI_API_TOKEN and the Buffer vars from ../scripts/.env.
import { readFile } from "node:fs/promises";
import { composePost, resolveHandles, fetchHtml, xLength, isComparison } from "../src/x-post/compose.ts";

const env = await readFile(new URL("../../scripts/.env", import.meta.url), "utf-8");
for (const line of env.split(/\r?\n/)) {
  const m = line.match(/^\s*([\w.-]+)\s*=\s*(.*)?\s*$/);
  if (m && process.env[m[1]] === undefined) process.env[m[1]] = (m[2] || "").replace(/^["']|["']$/g, "");
}
const { STRAPI_URL, STRAPI_API_TOKEN } = process.env;
const bufferDraft = process.argv.includes("--buffer-draft");
const slugs = process.argv.slice(2).filter((a) => !a.startsWith("--"));

async function saveBufferDraft(text) {
  const { BUFFER_API_KEY, BUFFER_X_CHANNEL_ID } = process.env;
  if (!BUFFER_API_KEY || !BUFFER_X_CHANNEL_ID) throw new Error("Set BUFFER_API_KEY and BUFFER_X_CHANNEL_ID in scripts/.env");
  const query = `mutation {
    createPost(input: {
      text: ${JSON.stringify(text)},
      channelId: ${JSON.stringify(BUFFER_X_CHANNEL_ID)},
      schedulingType: automatic,
      mode: addToQueue,
      saveToDraft: true
    }) {
      ... on PostActionSuccess { post { id } }
      ... on MutationError { message }
    }
  }`;
  const res = await fetch("https://api.buffer.com", {
    method: "POST",
    headers: { Authorization: `Bearer ${BUFFER_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query }),
  });
  const body = await res.json().catch(() => ({}));
  const id = body?.data?.createPost?.post?.id;
  if (!id) throw new Error(`Buffer: ${body?.data?.createPost?.message ?? JSON.stringify(body?.errors ?? body)}`);
  return id;
}

const q = new URLSearchParams({
  locale: "en",
  sort: "firstPublishedAt:desc",
  "pagination[pageSize]": slugs.length ? "100" : "5",
  "populate[tags][fields][0]": "name",
});
const res = await fetch(`${STRAPI_URL}/api/articles?${q}`, { headers: { Authorization: `Bearer ${STRAPI_API_TOKEN}` } });
if (!res.ok) throw new Error(`Strapi HTTP ${res.status}`);
let { data } = await res.json();
if (slugs.length) data = data.filter((a) => slugs.includes(a.slug));

for (const a of data) {
  const article = { ...a, locale: a.locale ?? "en", tags: (a.tags ?? []).map((t) => t.name) };
  const handles = await resolveHandles(article, fetchHtml);
  const text = composePost(article, handles);
  console.log(`\n=== ${a.title}  [${isComparison(article) ? "comparison" : "post"}, ${xLength(text)}/280]`);
  console.log(text);
  if (bufferDraft) console.log(`\n-> saved as Buffer draft ${await saveBufferDraft(text)}`);
}
