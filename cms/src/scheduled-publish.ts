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
 *
 * Any failure (database still waking up, publish error, a query that never
 * answers) is retried every RETRY_MS. Until 2026-12-26 it wasn't: one failure
 * at the due minute left the article unpublished until the next CMS write.
 *
 * Timers can fire a few ms before the due time. Such a run publishes nothing, so
 * it must re-arm for that same article: until 2027-01-01 it skipped ahead to the
 * next schedule and the article never went out.
 */
const UID = "api::article.article";
const MAX_TIMEOUT_MS = 2_147_000_000; // setTimeout limit (~24.8 days); re-arms after that
const RETRY_MS = 60_000;
const RUN_TIMEOUT_MS = 3 * 60_000; // a hung run must not block the next ones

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

function withTimeout<T>(work: Promise<T>): Promise<T> {
  let limit: NodeJS.Timeout;
  const expired = new Promise<never>((_, reject) => {
    limit = setTimeout(() => reject(new Error(`no answer after ${RUN_TIMEOUT_MS / 1000} s`)), RUN_TIMEOUT_MS);
  });
  return Promise.race([work, expired]).finally(() => clearTimeout(limit));
}

function arm(strapi: Core.Strapi, delay: number) {
  clearTimeout(timer);
  timer = setTimeout(() => void runDue(strapi), delay);
}

async function runDue(strapi: Core.Strapi) {
  if (running) {
    arm(strapi, RETRY_MS);
    return;
  }
  running = true;
  let failed = false;
  try {
    const now = Date.now();
    const pending = await withTimeout(pendingSchedules(strapi));
    const attempted = new Set<string>();
    for (const { documentId, at } of pending.filter((p) => p.at <= now)) {
      attempted.add(documentId);
      try {
        await withTimeout(strapi.documents(UID).publish({ documentId, locale: "*" } as any));
        await withTimeout(
          strapi.db.query(UID).updateMany({
            where: { documentId },
            data: { scheduledPublishAt: null },
          }),
        );
        strapi.log.info(`[scheduled-publish] published ${documentId} (due ${new Date(at).toISOString()})`);
      } catch (error) {
        failed = true;
        strapi.log.error(`[scheduled-publish] failed to publish ${documentId}: ${error}`);
      }
    }
    const left = await withTimeout(pendingSchedules(strapi));
    // Still pending after an attempt: wait RETRY_MS instead of looping every second.
    if (left.some((p) => attempted.has(p.documentId))) failed = true;
    const next = left.map((p) => p.at).sort((a, b) => a - b)[0]; // may already be due
    clearTimeout(timer);
    if (failed) {
      arm(strapi, RETRY_MS);
    } else if (next !== undefined) {
      const delay = Math.max(Math.min(next - Date.now(), MAX_TIMEOUT_MS), 1000);
      arm(strapi, delay);
      strapi.log.info(`[scheduled-publish] next run at ${new Date(Date.now() + delay).toISOString()}`);
    }
  } catch (error) {
    strapi.log.error(`[scheduled-publish] scheduler error, retrying: ${error}`);
    arm(strapi, RETRY_MS);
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
