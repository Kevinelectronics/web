import type { Core } from "@strapi/strapi";
import { composePost, fetchHtml, resolveHandles, vendorDomains, isComparison } from "./compose";

/**
 * Posts every newly published article to X, through Buffer's API (free plan:
 * 3 channels, X included, 10 queued posts per channel at a time).
 *
 * After any write that publishes an article (admin Publish, the scheduled
 * publisher, REST writes with ?status=published), it waits a minute so every
 * locale is done, then picks articles that are published, have no
 * `xPostedAt`, and were first published after X_POST_SINCE (or after this
 * process started). One post per document: the `en` version if published,
 * else `es`. Buffer sends it X_POST_DELAY_MIN minutes later, so the site has
 * revalidated and X can read the page's card image by then.
 *
 * `xPostedAt` (not localized) is written to every row of the document,
 * draft included, so a republish copies it and never posts twice.
 *
 * Env (Render):
 *   X_POST_MODE         off (default) | dry (log the text, send nothing) | live
 *   BUFFER_API_KEY      Buffer → Settings → API
 *   BUFFER_X_CHANNEL_ID from `node scripts/buffer-channels.mjs`
 *   X_POST_SINCE        ISO date; older articles are never posted (default: boot time)
 *   X_POST_DELAY_MIN    minutes between publish and post (default 10)
 */
const UID = "api::article.article";
const BOOT = new Date().toISOString();

let timer: NodeJS.Timeout | undefined;
let running = false;

type Row = {
  id: number;
  documentId: string;
  locale: string;
  title: string;
  slug: string;
  excerpt: string | null;
  content: string | null;
  xPost: string | null;
  tags?: { name: string }[];
};

function publishesArticle(context: { uid: string; action: string; params?: unknown }) {
  if (context.uid !== UID) return false;
  if (context.action === "publish") return true;
  const status = (context.params as { status?: string } | undefined)?.status;
  return (context.action === "update" || context.action === "create") && status === "published";
}

async function sendToBuffer(text: string) {
  const delay = Number(process.env.X_POST_DELAY_MIN ?? 10);
  const dueAt = new Date(Date.now() + delay * 60_000).toISOString();
  const query = `mutation {
    createPost(input: {
      text: ${JSON.stringify(text)},
      channelId: ${JSON.stringify(process.env.BUFFER_X_CHANNEL_ID)},
      schedulingType: automatic,
      mode: customScheduled,
      dueAt: ${JSON.stringify(dueAt)}
    }) {
      ... on PostActionSuccess { post { id } }
      ... on MutationError { message }
    }
  }`;
  const res = await fetch("https://api.buffer.com", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.BUFFER_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query }),
    signal: AbortSignal.timeout(20_000),
  });
  const body: any = await res.json().catch(() => ({}));
  const id = body?.data?.createPost?.post?.id;
  if (!res.ok || !id) {
    const reason = body?.data?.createPost?.message ?? body?.errors?.[0]?.message ?? `HTTP ${res.status}`;
    throw new Error(`Buffer rejected the post: ${reason}`);
  }
  return { id: id as string, dueAt };
}

async function postNewArticles(strapi: Core.Strapi) {
  const mode = process.env.X_POST_MODE ?? "off";
  if (mode === "off" || running) return;
  if (mode === "live" && (!process.env.BUFFER_API_KEY || !process.env.BUFFER_X_CHANNEL_ID)) {
    strapi.log.warn("[x-post] X_POST_MODE=live but BUFFER_API_KEY or BUFFER_X_CHANNEL_ID is missing");
    return;
  }
  running = true;
  try {
    const since = process.env.X_POST_SINCE ?? BOOT;
    const rows: Row[] = await strapi.db.query(UID).findMany({
      where: { publishedAt: { $notNull: true }, xPostedAt: { $null: true }, firstPublishedAt: { $gte: since } },
      select: ["id", "documentId", "locale", "title", "slug", "excerpt", "content", "xPost"],
      populate: { tags: { select: ["name"] } },
    });
    const byDoc = new Map<string, Row>();
    for (const r of rows) {
      const current = byDoc.get(r.documentId);
      if (!current || (r.locale === "en" && current.locale !== "en")) byDoc.set(r.documentId, r);
    }

    for (const r of byDoc.values()) {
      try {
        const article = { ...r, tags: (r.tags ?? []).map((t) => t.name) };
        const handles = await resolveHandles(article, fetchHtml);
        const text = composePost(article, handles);
        if (!article.xPost && isComparison(article) && r.content) {
          const vendors = vendorDomains(r.content, r.title);
          strapi.log.info(`[x-post] "${r.title}": vendors ${vendors.join(", ") || "none"} → handles ${handles.join(", ") || "none"}`);
        }
        if (mode === "dry") {
          strapi.log.info(`[x-post] DRY RUN, would post:\n${text}`);
          continue;
        }
        const { id, dueAt } = await sendToBuffer(text);
        await strapi.db.query(UID).updateMany({
          where: { documentId: r.documentId },
          data: { xPostedAt: new Date().toISOString() },
        });
        strapi.log.info(`[x-post] queued "${r.title}" in Buffer (post ${id}, goes out ${dueAt})`);
      } catch (error) {
        strapi.log.error(`[x-post] "${r.title}" not posted: ${error}`);
      }
    }
  } catch (error) {
    strapi.log.error(`[x-post] failed: ${error}`);
  } finally {
    running = false;
  }
}

export function registerXPostMiddleware(strapi: Core.Strapi) {
  strapi.documents.use(async (context, next) => {
    const result = await next();
    if (publishesArticle(context)) {
      clearTimeout(timer);
      timer = setTimeout(() => void postNewArticles(strapi), 60_000);
    }
    return result;
  });
}
