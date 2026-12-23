import { timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";
import { LIST_TAG, STRAPI_CACHE_TAG, docTag, slugTag } from "@/lib/strapi";

/** Constant-time comparison, so response timing doesn't leak the secret. */
function secretMatches(given: string | null, expected: string): boolean {
  if (!given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

// Only what the CMS can legitimately send: Strapi document ids and URL slugs.
const ID_PATTERN = /^[a-z0-9]{10,40}$/;
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_ITEMS = 50;

function validList(value: unknown, pattern: RegExp): string[] | null {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > MAX_ITEMS) return null;
  if (!value.every((item) => typeof item === "string" && item.length <= 200 && pattern.test(item))) return null;
  return value as string[];
}

// Called by the CMS whenever an article or tag changes (cms/src/index.ts).
//
// Body { documentIds, slugs }: one (re)published article. Drops that article's
// cache entries plus the lists (home, landings, /articles, sitemap, llms.txt),
// so only those pages re-render. Body { all: true }, or no JSON body at all:
// drop the whole CMS cache, as before (unpublish, delete, tag renames, and a
// CMS that predates the targeted payload). Ids or slugs that aren't plain
// Strapi ids / URL slugs: 400, nothing purged.
//
// { expire: 0 } expires the cache immediately instead of serving stale
// content once more — the next visit gets the freshly published article.
export async function POST(request: Request) {
  const secret = process.env.REVALIDATE_SECRET;
  if (!secret || !secretMatches(request.headers.get("x-revalidate-secret"), secret)) {
    return Response.json({ revalidated: false }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as {
    all?: unknown;
    documentIds?: unknown;
    slugs?: unknown;
  } | null;
  const documentIds = body ? validList(body.documentIds, ID_PATTERN) : null;
  const slugs = body ? validList(body.slugs, SLUG_PATTERN) : null;

  if (body && body.all !== true && (!documentIds || !slugs)) {
    return Response.json({ revalidated: false, error: "invalid documentIds or slugs" }, { status: 400 });
  }
  if (!body || body.all === true || !documentIds || !slugs || documentIds.length + slugs.length === 0) {
    revalidateTag(STRAPI_CACHE_TAG, { expire: 0 });
    return Response.json({ revalidated: true, scope: "all", now: Date.now() });
  }

  revalidateTag(LIST_TAG, { expire: 0 });
  for (const id of documentIds) revalidateTag(docTag(id), { expire: 0 });
  for (const slug of slugs) revalidateTag(slugTag(slug), { expire: 0 });
  return Response.json({
    revalidated: true,
    scope: "targeted",
    documentIds: documentIds.length,
    slugs: slugs.length,
    now: Date.now(),
  });
}
