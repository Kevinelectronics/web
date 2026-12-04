import type { Core } from "@strapi/strapi";

/**
 * Scheduled publishing for articles, without polling.
 *
 * Set `scheduledPublishAt` (not localized, so one value covers every locale)
 * on a draft. Strapi reads the pending schedule once on boot and again after
 * every article write, then sleeps in a single in-memory timer until the next
 * due time and publishes every locale of that document. No cron and no
 * periodic queries: the Neon database only wakes up at boot, on writes, and at
 * the scheduled minute itself (see cms/config/database.ts for why that matters).
 *
 * After a successful publish the field is cleared, so unpublishing an article
 * later doesn't make it come back. A time already in the past (e.g. the service
 * was down at that minute) is published on the next boot or write.
 */
const UID = "api::article.article";
const MAX_TIMEOUT_MS = 2_147_000_000; // setTimeout limit (~24.8 days); re-arms after that

let timer: NodeJS.Timeout | undefined;
let rearmDebounce: NodeJS.Timeout | undefined;
let running = false;

async function pendingSchedules(strapi: Core.Strapi) {
  const rows: Array<{ documentId: string; scheduledPublishAt: string | null; publishedAt: string | null }> =
    await strapi.db.query(UID).findMany({
      where: { scheduledPublishAt: { $notNull: true } },
      select: ["documentId", "scheduledPublishAt", "publishedAt"],
    });
  const published = new Set(rows.filter((r) => r.publishedAt).map((r) => r.documentId));
  const byDoc = new Map<string, number>();
  for (const r of rows) {
    if (published.has(r.documentId) || !r.scheduledPublishAt) continue;
    byDoc.set(r.documentId, new Date(r.scheduledPublishAt).getTime());
  }
  return [...byDoc.entries()].map(([documentId, at]) => ({ documentId, at }));
}

async function runDue(strapi: Core.Strapi) {
  if (running) return;
  running = true;
  try {
    const now = Date.now();
    const pending = await pendingSchedules(strapi);
    for (const { documentId, at } of pending.filter((p) => p.at <= now)) {
      try {
        await strapi.documents(UID).publish({ documentId, locale: "*" } as any);
        await strapi.db.query(UID).updateMany({
          where: { documentId },
          data: { scheduledPublishAt: null },
        });
        strapi.log.info(`[scheduled-publish] published ${documentId} (due ${new Date(at).toISOString()})`);
      } catch (error) {
        strapi.log.error(`[scheduled-publish] failed to publish ${documentId}: ${error}`);
      }
    }
    const next = (await pendingSchedules(strapi)).map((p) => p.at).filter((t) => t > Date.now()).sort((a, b) => a - b)[0];
    clearTimeout(timer);
    if (next !== undefined) {
      const delay = Math.min(next - Date.now(), MAX_TIMEOUT_MS);
      timer = setTimeout(() => void runDue(strapi), Math.max(delay, 1000));
      strapi.log.info(`[scheduled-publish] next run at ${new Date(Date.now() + delay).toISOString()}`);
    }
  } catch (error) {
    strapi.log.error(`[scheduled-publish] scheduler error: ${error}`);
  } finally {
    running = false;
  }
}

/** Re-read the schedule shortly after any article write (debounced). */
export function registerScheduledPublishMiddleware(strapi: Core.Strapi) {
  strapi.documents.use(async (context, next) => {
    const result = await next();
    if (context.uid === UID && ["create", "update", "publish", "unpublish", "delete"].includes(context.action)) {
      clearTimeout(rearmDebounce);
      rearmDebounce = setTimeout(() => void runDue(strapi), 5000);
    }
    return result;
  });
}

export function startScheduledPublishing(strapi: Core.Strapi) {
  void runDue(strapi);
}
