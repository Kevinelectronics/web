import { cache } from "react";
import { strapiUrl } from "@/content/site";

export type StrapiImage = {
  url: string;
  alternativeText?: string | null;
  width?: number;
  height?: number;
};

export type Tag = {
  id: number;
  name: string;
  slug: string;
};

export type Article = {
  id: number;
  documentId: string;
  slug: string;
  title: string;
  excerpt?: string;
  content: string;
  coverImage?: StrapiImage | null;
  sourceUrl?: string | null;
  tags?: Tag[];
  featured?: boolean;
  publishedAt: string;
  locale: string;
};

type StrapiListResponse<T> = {
  data: T[];
};

// Render's free-tier CMS can take 60s+ to wake from a cold start — without a
// cap, a stale page (or a request nothing has warmed yet) blocks the whole
// SSR response for that long. Bail out well before that and let the callers'
// existing try/catch fall back to an empty state instead of hanging.
//
// Cached for a day and tagged so the CMS can purge it on publish (Strapi
// calls /api/revalidate, see cms/src/index.ts). A short revalidate meant
// any bot visit re-queried Strapi, which kept the Neon database from ever
// scaling to zero and ate the free compute-hour quota.
export const STRAPI_CACHE_TAG = "strapi";

class StrapiNotFoundError extends Error {
  constructor(path: string) {
    super(`Strapi 404: ${path}`);
  }
}

async function strapiFetch<T>(path: string): Promise<T> {
  const res = await fetch(`${strapiUrl}/api${path}`, {
    next: { revalidate: 86400, tags: [STRAPI_CACHE_TAG] },
    signal: AbortSignal.timeout(8000),
  });

  if (res.status === 404) {
    throw new StrapiNotFoundError(path);
  }
  if (!res.ok) {
    throw new Error(`Strapi request failed (${res.status}): ${path}`);
  }

  return res.json() as Promise<T>;
}

export function strapiImageUrl(url: string): string {
  if (url.startsWith("http")) return url;
  return `${strapiUrl}${url}`;
}

export async function getArticles(
  locale: string,
  tagSlug?: string,
): Promise<Article[]> {
  try {
    const tagFilter = tagSlug
      ? `&filters[tags][slug][$eq]=${encodeURIComponent(tagSlug)}`
      : "";
    // Strapi defaults to 25 results per page — without an explicit limit,
    // any locale with more than 25 published articles silently loses the
    // rest from the listing page and the sitemap.
    const json = await strapiFetch<StrapiListResponse<Article>>(
      `/articles?locale=${encodeURIComponent(locale)}&sort=publishedAt:desc&populate=coverImage,tags&status=published&pagination[limit]=200${tagFilter}`,
    );
    return json.data;
  } catch {
    return [];
  }
}

export async function getFeaturedArticles(
  locale: string,
  limit = 3,
  tagSlug?: string,
): Promise<Article[]> {
  try {
    const tagFilter = tagSlug
      ? `&filters[tags][slug][$eq]=${encodeURIComponent(tagSlug)}`
      : "";
    const json = await strapiFetch<StrapiListResponse<Article>>(
      `/articles?locale=${encodeURIComponent(locale)}&filters[featured][$eq]=true&sort=publishedAt:desc&populate=coverImage,tags&status=published&pagination[limit]=${limit}${tagFilter}`,
    );
    return json.data;
  } catch {
    return [];
  }
}

// Featured articles (max 5) first, then the rest — used on the articles
// listing page. Fetches both lists and dedupes client-side rather than
// filtering "not featured" server-side, so it doesn't depend on how
// existing rows resolve the `featured` field (false vs. null) before a
// migration backfills it.
export async function getArticlesFeaturedFirst(
  locale: string,
  tagSlug?: string,
): Promise<Article[]> {
  const [featured, all] = await Promise.all([
    getFeaturedArticles(locale, 5, tagSlug),
    getArticles(locale, tagSlug),
  ]);
  const featuredIds = new Set(featured.map((a) => a.id));
  return [...featured, ...all.filter((a) => !featuredIds.has(a.id))];
}

// No try/catch on purpose: "not found" (empty result) and "CMS unreachable"
// must stay different. Swallowing a timeout here used to make
// generateMetadata return {} — the page then went out as a 200 with no
// canonical, description, hreflang or OG image (seen on 55 pages right after
// a cache purge). Letting the error through makes Next answer 500, which
// Googlebot retries later instead of indexing a stripped-down page.
//
// cache() makes generateMetadata and the page share one lookup per request,
// so they can't disagree about whether the article exists.
export const getArticleBySlug = cache(async function getArticleBySlug(
  slug: string,
  locale: string,
): Promise<Article | null> {
  const json = await strapiFetch<StrapiListResponse<Article>>(
    `/articles?locale=${encodeURIComponent(locale)}&filters[slug][$eq]=${encodeURIComponent(slug)}&populate=coverImage,tags&status=published`,
  );
  return json.data[0] ?? null;
});

/**
 * The same article (Strapi document) in another locale, if published there.
 * Strapi answers 404 when the document has no published entry in that
 * locale — that's "not translated", not an error. Anything else throws.
 */
export async function getArticleTranslation(
  documentId: string,
  locale: string,
): Promise<{ slug: string; sourceUrl?: string | null } | null> {
  try {
    const json = await strapiFetch<{ data: { slug: string; sourceUrl?: string | null } | null }>(
      `/articles/${encodeURIComponent(documentId)}?locale=${encodeURIComponent(locale)}&fields[0]=slug&fields[1]=sourceUrl&status=published`,
    );
    return json.data ?? null;
  } catch (error) {
    if (error instanceof StrapiNotFoundError) return null;
    throw error;
  }
}

/**
 * Syndicated copies (Medium, dev.to, ...) are English posts, so only the
 * `en` entry is a true copy that defers its canonical to the source. A
 * Spanish translation carrying the same sourceUrl is a different-language
 * page: canonicalizing it to an English URL is wrong (Google ignores
 * cross-language canonicals or drops the page), so it stays self-canonical,
 * gets hreflang and goes in the sitemap like any local original.
 */
export const SYNDICATION_LOCALE = "en";

export function isSyndicatedCopy(
  article: { sourceUrl?: string | null },
  locale: string,
): boolean {
  return Boolean(article.sourceUrl) && locale === SYNDICATION_LOCALE;
}

/**
 * For a slug that doesn't exist in `locale`, find where it really lives:
 * the article's translation in `locale` if there is one, otherwise the
 * article in its own locale. Covers the locale switcher (which keeps the
 * slug when changing language) and old un-prefixed English URLs that the
 * /articles → /es/articles redirect lands on the wrong locale.
 */
export async function findArticleElsewhere(
  slug: string,
  locale: string,
  locales: readonly string[],
): Promise<string | null> {
  // Accented variants of a slug (e.g. "…-algorítmico" for "…-algoritmico")
  // get shared and indexed — Google even sent clicks to one that 404'd.
  // Slugs are plain ASCII, so strip the accents and retry in every locale.
  let decoded = slug;
  try {
    decoded = decodeURIComponent(slug);
  } catch {
    // Malformed escape sequence: keep the raw slug.
  }
  const ascii = decoded.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  if (ascii !== slug) {
    if (await getArticleBySlug(ascii, locale)) return `/${locale}/articles/${ascii}`;
    const moved = await findArticleElsewhere(ascii, locale, locales);
    if (moved) return moved;
  }

  for (const other of locales) {
    if (other === locale) continue;
    const article = await getArticleBySlug(slug, other);
    if (!article) continue;
    const translated = await getArticleTranslation(article.documentId, locale);
    return translated
      ? `/${locale}/articles/${translated.slug}`
      : `/${other}/articles/${article.slug}`;
  }
  return null;
}

// Other published articles for the "related articles" internal-linking
// module on article detail pages. Tries every one of the article's tags
// (not just the first) to widen the shared-topic pool, then — since a
// locale can have thin or inconsistent tagging, especially while ES
// content is still being built out — fills any remaining slots with the
// most recent other articles so every page links to at least `limit`
// others instead of sitting as an island until tag coverage catches up.
export async function getRelatedArticles(
  locale: string,
  tags: Tag[] | undefined,
  excludeId: number,
  limit = 3,
): Promise<Article[]> {
  const byTag = new Map<number, Article>();
  for (const tag of tags ?? []) {
    if (byTag.size >= limit) break;
    const articles = await getArticles(locale, tag.slug);
    for (const article of articles) {
      if (article.id !== excludeId) byTag.set(article.id, article);
    }
  }

  const related = [...byTag.values()].slice(0, limit);

  if (related.length < limit) {
    const recent = await getArticles(locale);
    for (const article of recent) {
      if (related.length >= limit) break;
      if (article.id === excludeId) continue;
      if (related.some((a) => a.id === article.id)) continue;
      related.push(article);
    }
  }

  return related;
}

// Tags aren't locale-specific (a topic like "Langchain" is reused across
// languages) — only list ones actually used by a published article in the
// current locale, so the filter pills don't show empty sections.
export async function getTags(locale: string): Promise<Tag[]> {
  try {
    const json = await strapiFetch<StrapiListResponse<Tag>>(
      `/tags?sort=name:asc&filters[articles][locale][$eq]=${locale}&filters[articles][publishedAt][$notNull]=true`,
    );
    return json.data;
  } catch {
    return [];
  }
}
