import type { Core } from "@strapi/strapi";

/**
 * Keeps an article's original publication date when it's republished.
 *
 * Strapi resets `publishedAt` on every publish (editing a live article and
 * hitting Publish again, or a script writing with `?status=published`), so
 * the site showed old articles as published "today" and moved them to the
 * top of the list. `firstPublishedAt` (localized: each translation keeps its
 * own date) is set once per locale, the first time that locale is published,
 * and the site shows and sorts by it.
 *
 * The value is written to the draft row too: Strapi publishes by copying the
 * draft into a new published row, so a value only on the published row would
 * be lost on the next publish. Raw `strapi.db` writes don't go through the
 * document service, so they don't trigger another publish or cache purge.
 * It can be edited by hand in the admin if a date needs fixing.
 */
const UID = "api::article.article";

type Row = {
  documentId: string;
  locale: string;
  createdAt: string;
  publishedAt: string | null;
  firstPublishedAt: string | null;
};

async function setFirstPublished(strapi: Core.Strapi, documentId: string, locale: string, date: string) {
  await strapi.db.query(UID).updateMany({
    where: { documentId, locale },
    data: { firstPublishedAt: date },
  });
}

/** Give every newly published locale its first-publication date. */
async function syncFirstPublished(strapi: Core.Strapi) {
  const rows: Row[] = await strapi.db.query(UID).findMany({
    where: { publishedAt: { $notNull: true }, firstPublishedAt: { $null: true } },
    select: ["documentId", "locale", "publishedAt"],
  });
  for (const r of rows) {
    await setFirstPublished(strapi, r.documentId, r.locale, r.publishedAt!);
  }
}

const DAY = 86_400_000;

/**
 * One-off backfill for articles that existed before the field did. Their
 * real first-publish date is gone, and many were republished in bulk later
 * (e.g. 2026-09-08, 2026-11-04, 2026-12-06, 2026-12-11), so `publishedAt` is
 * wrong for them. Heuristic: if a locale was published long after it was
 * created, or in the same minute as other articles (a bulk republish), use
 * its creation date; otherwise its current `publishedAt` is the real one.
 * Scheduled publishes land on a round minute (hh:00) and are never treated
 * as bulk. Runs only while no article has the field set yet.
 */
async function backfillOnce(strapi: Core.Strapi) {
  const already = await strapi.db.query(UID).count({ where: { firstPublishedAt: { $notNull: true } } });
  if (already > 0) return;

  const published: Row[] = await strapi.db.query(UID).findMany({
    where: { publishedAt: { $notNull: true } },
    select: ["documentId", "locale", "publishedAt"],
  });
  const drafts: Row[] = await strapi.db.query(UID).findMany({
    where: { publishedAt: { $null: true } },
    select: ["documentId", "locale", "createdAt"],
  });
  const createdAt = new Map(drafts.map((d) => [`${d.documentId}|${d.locale}`, d.createdAt]));

  const docsPerMinute = new Map<string, Set<string>>();
  for (const r of published) {
    const minute = r.publishedAt!.slice(0, 16);
    if (!docsPerMinute.has(minute)) docsPerMinute.set(minute, new Set());
    docsPerMinute.get(minute)!.add(r.documentId);
  }

  for (const r of published) {
    const created = createdAt.get(`${r.documentId}|${r.locale}`);
    const minute = r.publishedAt!.slice(0, 16);
    const bulk = docsPerMinute.get(minute)!.size >= 2 && !minute.endsWith(":00");
    const late = created !== undefined && Date.parse(r.publishedAt!) - Date.parse(created) > 8 * DAY;
    const date = created && (bulk || late) ? created : r.publishedAt!;
    await setFirstPublished(strapi, r.documentId, r.locale, date);
  }
  strapi.log.info(`[first-published] backfilled ${published.length} published locales`);
}

/** Set the date right after any write that can publish an article. */
export function registerFirstPublishedMiddleware(strapi: Core.Strapi) {
  strapi.documents.use(async (context, next) => {
    const result = await next();
    if (context.uid === UID && ["create", "update", "publish"].includes(context.action)) {
      try {
        await syncFirstPublished(strapi);
      } catch (error) {
        strapi.log.error(`[first-published] sync failed: ${error}`);
      }
    }
    return result;
  });
}

export async function initFirstPublished(strapi: Core.Strapi) {
  try {
    await backfillOnce(strapi);
    await syncFirstPublished(strapi);
  } catch (error) {
    strapi.log.error(`[first-published] init failed: ${error}`);
  }
}
