import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import Container from "@/components/Container";
import ArticleCard from "@/components/ArticleCard";
import { Link } from "@/i18n/navigation";
import { getArticlesFeaturedFirst, getTags } from "@/lib/strapi";
import { pillarSlugs } from "@/content/internalLinks";
import type { Locale } from "@/i18n/routing";

/**
 * Cards per page. Rendering all ~95 at once made the list the heaviest page
 * on the site (690 KB of HTML, mobile Lighthouse 56, LCP ~6 s).
 */
const PAGE_SIZE = 24;

type SearchParams = { tag?: string; page?: string };

/** "2" → 2. Missing → 1. Anything else ("0", "abc", "1.5") → null (404). */
function parsePage(raw: string | undefined): number | null {
  if (raw === undefined) return 1;
  return /^[1-9]\d*$/.test(raw) ? Number(raw) : null;
}

/** Path for a page of the list, keeping the active tag. Page 1 has no ?page. */
function listHref(page: number, tag?: string): string {
  const query = new URLSearchParams();
  if (tag) query.set("tag", tag);
  if (page > 1) query.set("page", String(page));
  const qs = query.toString();
  return `/articles${qs ? `?${qs}` : ""}`;
}

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<SearchParams>;
}): Promise<Metadata> {
  const { locale } = await params;
  const { tag, page: rawPage } = await searchParams;
  const page = parsePage(rawPage) ?? 1;
  const t = await getTranslations({ locale, namespace: "articles" });
  const pageSuffix = page > 1 ? ` — ${t("pageTitle", { page })}` : "";

  // Tag-filtered views are faceted navigation over the same articles, not
  // unique content of their own — give them their own title/description for
  // clarity when shared, but keep them out of the index so they don't
  // compete with (or dilute) the main articles list in search results.
  if (tag) {
    const tags = await getTags(locale);
    const tagName = tags.find((tagItem) => tagItem.slug === tag)?.name ?? tag;

    const tagTitle = `${tagName} — ${t("title")}${pageSuffix}`;
    return {
      title: tagTitle,
      description: t("tagMetaDescription", { tag: tagName }),
      openGraph: { title: tagTitle, description: t("tagMetaDescription", { tag: tagName }) },
      alternates: { canonical: `/${locale}${listHref(page, tag)}` },
      robots: { index: false, follow: true },
    };
  }

  // Most articles currently only exist in the "en" locale (see
  // getArticles/getTags) — noindex the list for a locale with nothing to
  // show yet rather than let a near-empty page sit in the index.
  const articles = await getArticlesFeaturedFirst(locale);
  const title = `${t("title")}${pageSuffix}`;

  return {
    title,
    description: t("metaDescription"),
    // Without this the list inherited the home page's og:title.
    openGraph: { title, description: t("metaDescription") },
    alternates: {
      // Each page of the list is its own canonical (Google's guidance for
      // pagination). Only page 1 has hreflang: the locales have different
      // article counts, so page 3 in Spanish isn't page 3 in English.
      canonical: `/${locale}${listHref(page)}`,
      ...(page === 1
        ? {
            languages: {
              es: "/es/articles",
              en: "/en/articles",
              "x-default": "/en/articles",
            },
          }
        : {}),
    },
    ...(articles.length === 0 ? { robots: { index: false, follow: true } } : {}),
  };
}

export default async function ArticlesPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const { locale } = await params;
  const { tag: activeTag, page: rawPage } = await searchParams;
  // Still dynamic (searchParams), but its CMS data comes from the data cache.
  setRequestLocale(locale);
  const t = await getTranslations("articles");
  const [articles, tags] = await Promise.all([
    getArticlesFeaturedFirst(locale, activeTag),
    getTags(locale),
  ]);

  const page = parsePage(rawPage);
  const totalPages = Math.max(1, Math.ceil(articles.length / PAGE_SIZE));
  if (page === null || page > totalPages) notFound();
  const pageArticles = articles.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  // Hub of priority articles (src/content/internalLinks.ts). /articles is
  // linked from every page, so this is the strongest internal link the site
  // can give them. Only on the unfiltered first page, the one that's indexed
  // with hreflang.
  const guides =
    page === 1 && !activeTag
      ? pillarSlugs(locale as Locale)
          .map((slug) => articles.find((a) => a.slug === slug))
          .filter((a) => a !== undefined)
      : [];

  return (
    <section className="py-16 sm:py-24">
      <Container>
        <p className="text-sm font-medium uppercase tracking-wide text-accent">
          {t("title")}
        </p>
        <h1 className="mt-2 font-display text-2xl font-medium tracking-tight text-ink sm:text-3xl">
          {t("subtitle")}
        </h1>

        {tags.length > 0 && (
          <div className="mt-6 flex flex-wrap gap-2">
            <Link
              href="/articles"
              className={`rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
                !activeTag
                  ? "bg-accent text-white"
                  : "bg-accent-soft text-accent-strong hover:bg-accent/20"
              }`}
            >
              {t("allTags")}
            </Link>
            {tags.map((tag) => (
              <Link
                key={tag.id}
                href={`/articles?tag=${tag.slug}`}
                className={`rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
                  activeTag === tag.slug
                    ? "bg-accent text-white"
                    : "bg-accent-soft text-accent-strong hover:bg-accent/20"
                }`}
              >
                {tag.name}
              </Link>
            ))}
          </div>
        )}

        {guides.length > 0 && (
          <nav aria-label={t("guidesTitle")} className="mt-10 rounded-2xl border border-line bg-paper p-6">
            <h2 className="text-sm font-medium uppercase tracking-wide text-accent">{t("guidesTitle")}</h2>
            <ul className="mt-4 grid gap-x-8 gap-y-3 sm:grid-cols-2">
              {guides.map((guide) => (
                <li key={guide.id}>
                  <Link
                    href={`/articles/${guide.slug}`}
                    data-internal-link="hub"
                    className="text-ink hover:text-accent hover:underline"
                  >
                    {guide.title}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}

        <div className="mt-10">
          {articles.length === 0 ? (
            <div className="text-ink-soft">
              <p>{t("empty")}</p>
              <p className="mt-4">
                {t("emptyOtherLocaleHint")}{" "}
                <Link
                  href="/articles"
                  locale={locale === "es" ? "en" : "es"}
                  className="font-medium text-accent hover:underline"
                >
                  {t("emptyOtherLocaleCta")} →
                </Link>
              </p>
            </div>
          ) : (
            pageArticles.map((article) => (
              <ArticleCard key={article.id} article={article} />
            ))
          )}
        </div>

        {totalPages > 1 && (
          // Plain links, not a "load more" button: crawlers follow them to
          // reach every article from the list.
          <nav
            aria-label={t("pageOf", { page, total: totalPages })}
            className="mt-10 flex items-center justify-between gap-4 text-sm font-medium"
          >
            {page > 1 ? (
              <Link href={listHref(page - 1, activeTag)} rel="prev" className="text-accent hover:underline">
                ← {t("pagePrev")}
              </Link>
            ) : (
              <span />
            )}
            <span className="text-ink-soft">{t("pageOf", { page, total: totalPages })}</span>
            {page < totalPages ? (
              <Link href={listHref(page + 1, activeTag)} rel="next" className="text-accent hover:underline">
                {t("pageNext")} →
              </Link>
            ) : (
              <span />
            )}
          </nav>
        )}
      </Container>
    </section>
  );
}
