import { cache } from "react";
import { strapiUrl } from "@/content/site";
import { FEATURED, clusterForSlug, pillarSlug } from "@/content/internalLinks";
import type { Locale } from "@/i18n/routing";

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
  /** Last publish: Strapi resets it every time an article is republished. */
  publishedAt: string;
  /** Original publication date, kept across republishes (cms/src/first-published.ts). */
  firstPublishedAt?: string | null;
  locale: string;
};

/** What listings (cards, related, sitemap) get: everything but the body. */
export type ArticleSummary = Omit<Article, "content">;

type StrapiListResponse<T> = {
  data: T[];
};

// Render's free-tier CMS can take 60s+ to wake from a cold start — without a
// cap, a stale page (or a request nothing has warmed yet) blocks the whole
// SSR response for that long. Bail out well before that and let the callers'
// existing try/catch fall back to an empty state instead of hanging.
//
// Every CMS response is cached and tagged, and the CMS purges by tag when it
// publishes (Strapi calls /api/revalidate, see cms/src/index.ts):
//
// - STRAPI_CACHE_TAG ("strapi") is on everything: the full purge, used for
//   tag renames, deletions and anything the CMS can't pin to one article.
// - LIST_TAG: the article lists behind /articles, the home and landing
//   "featured" blocks, the sitemap and llms.txt. Purged on every publish.
// - slug:<slug> / doc:<documentId>: one article. Purged when that article is
//   (re)published, so only its own pages re-render.
// - The "Keep reading" block on article pages reads its own copy of the list
//   (RELATED_TAG, see getRelatedArticles), which publishing does NOT purge.
//
// Until 2026-12-22 every publish purged "strapi" as a whole. Each of the
// ~220 article pages then re-rendered (~0.5 s of CPU each) on its next bot
// visit; with several publishes a day that used up Vercel Hobby's 4 h of
// Fluid Active CPU and Vercel paused the whole team. Keep publishes targeted.
export const STRAPI_CACHE_TAG = "strapi";
export const LIST_TAG = "strapi-list";
const RELATED_TAG = "strapi-related";

/** Cache tag of one article slug (any locale). */
export const slugTag = (slug: string) => `strapi-slug:${slug}`;
/** Cache tag of one Strapi document (all its locales). */
export const docTag = (documentId: string) => `strapi-doc:${documentId}`;

const DAY = 86400;
// Purges keep content fresh, so time-based expiry is only a safety net.
const ARTICLE_TTL = 30 * DAY;
const LIST_TTL = 30 * DAY;
// Related links only go stale when another article changes title or slug.
const RELATED_TTL = 7 * DAY;

class StrapiNotFoundError extends Error {
  constructor(path: string) {
    super(`Strapi 404: ${path}`);
  }
}

async function strapiFetch<T>(
  path: string,
  { tags, revalidate }: { tags: string[]; revalidate: number },
): Promise<T> {
  const res = await fetch(`${strapiUrl}/api${path}`, {
    next: { revalidate, tags: [STRAPI_CACHE_TAG, ...tags] },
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

// Only the fields the site renders. Strapi otherwise returns every image
// format and every tag column, which on a single article is noise but adds up.
const POPULATE_SLIM =
  "populate[coverImage][fields][0]=url&populate[coverImage][fields][1]=alternativeText" +
  "&populate[coverImage][fields][2]=width&populate[coverImage][fields][3]=height" +
  "&populate[tags][fields][0]=name&populate[tags][fields][1]=slug";

// Listings never show the article body, and asking for it was the single
// biggest cost on the free tiers: with ~90 articles per locale the full list
// weighed ~2 MB, which is over the Next.js data cache's 2 MB per-entry limit
// (bodies are stored base64, +33%). So it was never cached — every visit to
// /articles, the sitemap and related-article lookups re-queried Strapi,
// burning Neon's 5 GB/month network transfer (80% by 2026-12-09) and Vercel
// CPU. Without `content` the same list is ~95 KB. Keep `content` out of here.
const LIST_FIELDS =
  "fields[0]=title&fields[1]=slug&fields[2]=excerpt&fields[3]=sourceUrl" +
  `&fields[4]=featured&fields[5]=publishedAt&fields[6]=locale&fields[7]=firstPublishedAt&${POPULATE_SLIM}`;

/** The date shown on the site: when the article first went live. */
export function articleDate(article: Pick<Article, "publishedAt" | "firstPublishedAt">): string {
  return article.firstPublishedAt ?? article.publishedAt;
}

export function strapiImageUrl(url: string): string {
  if (url.startsWith("http")) return url;
  return `${strapiUrl}${url}`;
}

function articleListPath(locale: string, tagSlug?: string): string {
  const tagFilter = tagSlug ? `&filters[tags][slug][$eq]=${encodeURIComponent(tagSlug)}` : "";
  // Strapi defaults to 25 results per page — without an explicit limit,
  // any locale with more than 25 published articles silently loses the
  // rest from the listing page and the sitemap.
  return `/articles?locale=${encodeURIComponent(locale)}&sort[0]=firstPublishedAt:desc&sort[1]=publishedAt:desc&${LIST_FIELDS}&status=published&pagination[limit]=200${tagFilter}`;
}

export async function getArticles(
  locale: string,
  tagSlug?: string,
): Promise<ArticleSummary[]> {
  try {
    const json = await strapiFetch<StrapiListResponse<ArticleSummary>>(articleListPath(locale, tagSlug), {
      tags: [LIST_TAG],
      revalidate: LIST_TTL,
    });
    return json.data;
  } catch {
    return [];
  }
}

/**
 * The featured articles of a locale, in the order of FEATURED
 * (src/content/internalLinks.ts, most viewed first). Read from the cached
 * list, so it costs no extra CMS request.
 */
export async function getFeaturedArticles(
  locale: string,
  limit = 3,
  tagSlug?: string,
): Promise<ArticleSummary[]> {
  const articles = await getArticles(locale, tagSlug);
  return (FEATURED[locale as Locale] ?? [])
    .map((slug) => articles.find((article) => article.slug === slug))
    .filter((article) => article !== undefined)
    .slice(0, limit)
    .map((article) => ({ ...article, featured: true }));
}

// Featured articles (max 5) first, then the rest — used on the articles
// listing page. Fetches both lists and dedupes client-side rather than
// filtering "not featured" server-side, so it doesn't depend on how
// existing rows resolve the `featured` field (false vs. null) before a
// migration backfills it.
export async function getArticlesFeaturedFirst(
  locale: string,
  tagSlug?: string,
): Promise<ArticleSummary[]> {
  const [featured, all] = await Promise.all([
    getFeaturedArticles(locale, 5, tagSlug),
    getArticles(locale, tagSlug),
  ]);
  const featuredIds = new Set(featured.map((a) => a.id));
  // Strapi's own "featured" checkbox is no longer used: clear it so old
  // ticks don't keep showing the badge.
  return [
    ...featured,
    ...all.filter((a) => !featuredIds.has(a.id)).map((a) => ({ ...a, featured: false })),
  ];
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
    `/articles?locale=${encodeURIComponent(locale)}&filters[slug][$eq]=${encodeURIComponent(slug)}&${POPULATE_SLIM}&status=published`,
    { tags: [slugTag(slug)], revalidate: ARTICLE_TTL },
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
      { tags: [docTag(documentId)], revalidate: ARTICLE_TTL },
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

// The same list as getArticles(locale), cached separately under RELATED_TAG.
// The data cache keys on the URL, so `pagination[withCount]=false` (a no-op:
// nothing here reads the total) keeps this entry apart from LIST_TAG's.
// Publishing purges the lists but not this copy: otherwise every article page
// would re-render after every publish, just to maybe show the new article in
// its "Keep reading" block. A new article joins those blocks within
// RELATED_TTL; unpublish/delete do a full purge, so no page keeps linking to
// an article that's gone.
async function getRelatedCandidates(locale: string): Promise<ArticleSummary[]> {
  try {
    const json = await strapiFetch<StrapiListResponse<ArticleSummary>>(
      `${articleListPath(locale)}&pagination[withCount]=false`,
      { tags: [RELATED_TAG], revalidate: RELATED_TTL },
    );
    return json.data;
  } catch {
    return [];
  }
}

// "Keep reading" block on article pages (internal linking strategy in
// src/content/internalLinks.ts). One cached list fetch instead of one per
// tag: the list already carries each article's tags.
//
// Order: the article's topic cluster's pillar (a priority article close to
// page one) first, then other articles from the same cluster, then ones that
// share tags, then the most recent, so no page is an island. Within each
// group, self-canonical pages go first: an English Medium import points its
// canonical at Medium, so a link to it helps readers but not this site.
export async function getRelatedArticles(
  locale: Locale,
  article: Pick<Article, "id" | "slug" | "tags">,
  limit = 4,
): Promise<{ pillar: ArticleSummary | null; related: ArticleSummary[] }> {
  const all = (await getRelatedCandidates(locale)).filter((a) => a.id !== article.id);
  const cluster = clusterForSlug(article.slug);
  const pillarTarget = cluster ? pillarSlug(cluster, locale) : undefined;
  const pillar = all.find((a) => a.slug === pillarTarget) ?? null;

  const tagIds = new Set((article.tags ?? []).map((tag) => tag.id));
  const score = (a: ArticleSummary) =>
    (cluster && clusterForSlug(a.slug) === cluster ? 100 : 0) +
    (a.tags ?? []).filter((tag) => tagIds.has(tag.id)).length * 10 +
    (isSyndicatedCopy(a, locale) ? 0 : 5);

  // Array.prototype.sort is stable, so ties keep the list's newest-first order.
  const related = all
    .filter((a) => a.id !== pillar?.id)
    .map((a) => ({ a, s: score(a) }))
    .sort((x, y) => y.s - x.s)
    .slice(0, pillar ? limit - 1 : limit)
    .map(({ a }) => a);

  return { pillar, related };
}

// Tags aren't locale-specific (a topic like "Langchain" is reused across
// languages) — only list ones actually used by a published article in the
// current locale, so the filter pills don't show empty sections.
export async function getTags(locale: string): Promise<Tag[]> {
  try {
    const json = await strapiFetch<StrapiListResponse<Tag>>(
      `/tags?sort=name:asc&filters[articles][locale][$eq]=${locale}&filters[articles][publishedAt][$notNull]=true`,
      { tags: [LIST_TAG], revalidate: LIST_TTL },
    );
    return json.data;
  } catch {
    return [];
  }
}
