import type { Core } from "@strapi/strapi";
import {
  registerScheduledPublishMiddleware,
  startScheduledPublishing,
} from "./scheduled-publish";
import { initFirstPublished, registerFirstPublishedMiddleware } from "./first-published";
import { registerXPostMiddleware } from "./x-post";

/**
 * Grants the public role read-only access to published articles and tags,
 * so the Next.js site can fetch them without an API token. Runs
 * idempotently on every boot (including on Strapi Cloud after deploy),
 * so no manual click-through in the admin panel is required.
 */
async function grantPublicArticleReadAccess(strapi: Core.Strapi) {
  const publicRole = await strapi
    .query("plugin::users-permissions.role")
    .findOne({ where: { type: "public" } });

  if (!publicRole) return;

  const actions = [
    "api::article.article.find",
    "api::article.article.findOne",
    "api::tag.tag.find",
    "api::tag.tag.findOne",
    // Write-only: the public role can submit a lead, but reading, updating,
    // and deleting are not exposed by the route (see api/lead/routes) — this
    // permission alone can't be used to list or read other people's leads.
    "api::lead.lead.create",
  ];

  for (const action of actions) {
    const existing = await strapi
      .query("plugin::users-permissions.permission")
      .findOne({ where: { action, role: publicRole.id } });

    if (!existing) {
      await strapi.query("plugin::users-permissions.permission").create({
        data: { action, role: publicRole.id },
      });
    }
  }
}

// Only actions that change what the public site shows. Each purge makes the
// affected pages re-query Strapi (and Neon) and re-render on their next visit.
// Articles use draft & publish: saving a draft, the Medium import
// script and push-translation create/update drafts that nobody sees yet, so
// they must not purge — the purge happens when the draft is published.
// Tags have no draft state, but a brand-new tag isn't on any published
// article until that article is published, so only rename/delete count.
const REVALIDATING_ACTIONS: Record<string, string[]> = {
  "api::article.article": ["publish", "unpublish", "delete"],
  "api::tag.tag": ["update", "delete"],
};

function changesPublicSite(context: { uid: string; action: string; params?: unknown }) {
  if (REVALIDATING_ACTIONS[context.uid]?.includes(context.action)) return true;
  // REST writes with `?status=published` (publish-article.mjs and other
  // scripts) publish inside the document service's own update/create, which
  // calls its internal publish() and never passes through this middleware
  // as a "publish" action — so catch them here.
  const status = (context.params as { status?: string } | undefined)?.status;
  return (
    context.uid === "api::article.article" &&
    (context.action === "update" || context.action === "create") &&
    status === "published"
  );
}

const ARTICLE_UID = "api::article.article";

/** Every slug (draft and published rows, all locales) of one article document. */
async function articleSlugs(strapi: Core.Strapi, documentId: string): Promise<string[]> {
  const rows = (await strapi.db
    .query(ARTICLE_UID)
    .findMany({ where: { documentId }, select: ["slug"] })) as { slug?: string | null }[];
  return rows.map((row) => row.slug).filter((slug): slug is string => Boolean(slug));
}

/**
 * The site caches CMS responses for weeks (so bot traffic neither keeps the
 * Neon database awake nor burns Vercel CPU). Whenever an article or tag
 * changes, tell the site which cache entries to drop so the change shows up on
 * the next visit. Debounced because one save in the admin fires several
 * document actions (update + publish, one per locale, ...). Skipped when
 * REVALIDATE_SECRET is unset (local dev).
 *
 * Targeted on purpose: a (re)published article sends its documentId and its
 * slugs (before and after, so a renamed slug's old URL is refreshed too), and
 * the site re-renders only that article plus the lists. Purging everything on
 * each publish re-rendered all ~220 article pages and got Vercel to pause the
 * site on 2026-12-22. Unpublish, delete and tag changes still purge
 * everything ("all"), because other pages may link to what disappeared.
 */
function registerSiteRevalidation(strapi: Core.Strapi) {
  const MAX_PER_CALL = 50; // same limit as web/src/app/api/revalidate
  const secret = process.env.REVALIDATE_SECRET;
  if (!secret) return;

  const url = `${process.env.SITE_URL ?? "https://kevinmeneses.com"}/api/revalidate`;
  let timer: NodeJS.Timeout | undefined;
  let pending = { all: false, documentIds: new Set<string>(), slugs: new Set<string>() };

  const revalidateSite = () => {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      const batch = pending;
      pending = { all: false, documentIds: new Set(), slugs: new Set() };
      // The site rejects more than 50 ids or slugs per call, so a bulk edit
      // (many publishes inside the debounce window) is sent in groups.
      const ids = [...batch.documentIds];
      const slugs = [...batch.slugs];
      const bodies: object[] = batch.all ? [{ all: true }] : [];
      for (let i = 0; !batch.all && i < Math.max(ids.length, slugs.length); i += MAX_PER_CALL) {
        bodies.push({
          documentIds: ids.slice(i, i + MAX_PER_CALL),
          slugs: slugs.slice(i, i + MAX_PER_CALL),
        });
      }
      for (const body of bodies) {
        try {
          const res = await fetch(url, {
            method: "POST",
            headers: { "x-revalidate-secret": secret, "content-type": "application/json" },
            body: JSON.stringify(body),
          });
          if (!res.ok) strapi.log.warn(`Site revalidation failed: ${res.status}`);
          else strapi.log.info(`Site revalidated: ${JSON.stringify(body)}`);
        } catch (error) {
          strapi.log.warn(`Site revalidation failed: ${error}`);
        }
      }
    }, 2000);
  };

  strapi.documents.use(async (context, next) => {
    if (!changesPublicSite(context)) return next();

    const isArticle = context.uid === ARTICLE_UID;
    const targeted = isArticle && ["publish", "update", "create"].includes(context.action);
    const documentId = (context.params as { documentId?: string } | undefined)?.documentId;
    // Slugs before the write: a republish can rename the slug, and the old
    // URL's cached page must go too.
    const before = targeted && documentId ? await articleSlugs(strapi, documentId).catch(() => []) : [];

    const result = await next();

    const resultId =
      (result as { documentId?: string } | null)?.documentId ??
      (result as { entries?: { documentId?: string }[] } | null)?.entries?.[0]?.documentId;
    const id = documentId ?? resultId;
    if (!targeted || !id) {
      pending.all = true;
    } else {
      pending.documentIds.add(id);
      const after = await articleSlugs(strapi, id).catch(() => []);
      [...before, ...after].forEach((slug) => pending.slugs.add(slug));
    }
    revalidateSite();
    return result;
  });
}

export default {
  register({ strapi }: { strapi: Core.Strapi }) {
    registerSiteRevalidation(strapi);
    registerScheduledPublishMiddleware(strapi);
    registerFirstPublishedMiddleware(strapi);
    registerXPostMiddleware(strapi);
  },

  async bootstrap({ strapi }: { strapi: Core.Strapi }) {
    await grantPublicArticleReadAccess(strapi);
    await initFirstPublished(strapi);
    startScheduledPublishing(strapi);
  },
};
