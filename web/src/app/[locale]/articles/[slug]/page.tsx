import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import Image from "next/image";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { getTranslations, setRequestLocale } from "next-intl/server";
import Container from "@/components/Container";
import OutboundLinkParams from "@/components/OutboundLinkParams";
import { Link } from "@/i18n/navigation";
import {
  articleDate,
  findArticleElsewhere,
  getArticleBySlug,
  getArticleTranslation,
  getRelatedArticles,
  isSyndicatedCopy,
  strapiImageUrl,
} from "@/lib/strapi";
import { routing, type Locale } from "@/i18n/routing";
import { buildMetaDescription, extractFaqs, jsonLdHtml } from "@/lib/seo";
import { siteUrl, socials } from "@/content/site";
import MarkdownParagraph from "@/components/MarkdownParagraph";
import MarkdownLink from "@/components/MarkdownLink";
import MarkdownImage from "@/components/MarkdownImage";
import MarkdownTable from "@/components/MarkdownTable";
import ArticleServiceBox from "@/components/ArticleServiceBox";
import { remarkAutoLink } from "@/lib/autoLink";

/**
 * hreflang map for an article: this locale plus every published translation
 * that is itself canonical here. A translation that's a syndicated copy
 * points its canonical at Medium/dev.to, so pointing hreflang at it would
 * send Google to a page that says "index the other one".
 */
async function articleLanguages(
  documentId: string,
  locale: string,
  slug: string,
): Promise<Record<string, string> | undefined> {
  const languages: Record<string, string> = { [locale]: `/${locale}/articles/${slug}` };
  for (const other of routing.locales) {
    if (other === locale) continue;
    const translated = await getArticleTranslation(documentId, other);
    if (translated && !isSyndicatedCopy(translated, other)) {
      languages[other] = `/${other}/articles/${translated.slug}`;
    }
  }
  return Object.keys(languages).length > 1 ? languages : undefined;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  const article = await getArticleBySlug(slug, locale);

  if (!article) {
    const elsewhere = await findArticleElsewhere(slug, locale, routing.locales);
    if (elsewhere) permanentRedirect(elsewhere);
    return {};
  }

  // Content imported from Medium published there first — point the
  // canonical tag back at the original so Google doesn't see two competing
  // copies of the same article (it would otherwise favor Medium's higher
  // domain authority anyway, but without a canonical both copies risk being
  // flagged as duplicate content instead of just one deferring to the other).
  const syndicated = isSyndicatedCopy(article, locale);
  const canonical = syndicated ? article.sourceUrl! : `/${locale}/articles/${slug}`;
  const description = buildMetaDescription(article.excerpt, article.content);
  const cover = article.coverImage ? [strapiImageUrl(article.coverImage.url)] : undefined;

  return {
    // `absolute` skips the root layout's `%s — Kevin Meneses` title
    // template — CMS-authored titles are already long listicle-style
    // headlines, and the extra suffix was pushing many of them past the
    // ~60-char budget search engines display before truncating.
    title: { absolute: article.title },
    description,
    alternates: {
      canonical,
      // hreflang only for local originals — syndicated copies already point
      // their canonical at Medium.
      languages: syndicated ? undefined : await articleLanguages(article.documentId, locale, slug),
    },
    openGraph: {
      type: "article",
      title: article.title,
      description,
      publishedTime: articleDate(article),
      modifiedTime: article.publishedAt,
      images: cover,
    },
    // The [locale] layout sets twitter:image to the profile photo; without
    // this override X shows that photo (and the site title) on every
    // article link instead of the article's cover.
    twitter: {
      card: "summary_large_image",
      title: article.title,
      description,
      ...(cover && { images: cover }),
    },
  };
}

// Empty list = nothing prerendered at build, but each article is rendered on
// its first visit and then served from the ISR cache (revalidated daily, or
// purged by the CMS through the "strapi" tag) instead of on every request.
export async function generateStaticParams() {
  return [];
}

export default async function ArticlePage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("articles");
  const nav = await getTranslations("nav");
  // No loading.tsx for this segment (the list's skeleton lives in the
  // (list) route group): a Suspense fallback would start streaming with a
  // 200 before this check, turning notFound() into a soft 404 and the
  // cross-locale permanentRedirect into a client-side redirect.
  const article = await getArticleBySlug(slug, locale);

  if (!article) {
    const elsewhere = await findArticleElsewhere(slug, locale, routing.locales);
    if (elsewhere) permanentRedirect(elsewhere);
    notFound();
  }

  const { pillar, related: relatedArticles } = await getRelatedArticles(locale as Locale, article);
  const description = buildMetaDescription(article.excerpt, article.content);
  const faqs = extractFaqs(article.content);

  const dateFormat = { year: "numeric", month: "long", day: "numeric" } as const;
  const firstPublished = articleDate(article);
  const date = new Date(firstPublished).toLocaleDateString(locale, dateFormat);
  // Republished at least a day after it first went live: say so, matching the
  // JSON-LD dateModified, so readers and Google see both dates consistently.
  const updated =
    Date.parse(article.publishedAt) - Date.parse(firstPublished) > 86_400_000
      ? new Date(article.publishedAt).toLocaleDateString(locale, dateFormat)
      : null;

  const articleUrl = `${siteUrl}/${locale}/articles/${slug}`;
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: nav("home"), item: `${siteUrl}/${locale}` },
      {
        "@type": "ListItem",
        position: 2,
        name: t("title"),
        item: `${siteUrl}/${locale}/articles`,
      },
      { "@type": "ListItem", position: 3, name: article.title, item: articleUrl },
    ],
  };

  // Only claim Article schema for content we're the canonical source for —
  // syndicated posts already point their canonical (and sitemap entry)
  // elsewhere, so asserting mainEntityOfPage here would contradict that.
  const articleJsonLd = isSyndicatedCopy(article, locale)
    ? null
    : {
        "@context": "https://schema.org",
        "@type": "Article",
        headline: article.title,
        description,
        image: article.coverImage
          ? [strapiImageUrl(article.coverImage.url)]
          : undefined,
        datePublished: articleDate(article),
        dateModified: article.publishedAt,
        mainEntityOfPage: { "@type": "WebPage", "@id": articleUrl },
        author: {
          "@type": "Person",
          name: "Kevin Meneses",
          url: siteUrl,
          sameAs: [socials.linkedin, socials.medium, socials.youtube, socials.github],
        },
      };

  // FAQPage schema describes what's visibly rendered on this page, so it
  // applies regardless of canonical status — unlike Article/BreadcrumbList
  // above, it isn't a claim about which domain originated the content.
  const faqJsonLd =
    faqs.length > 0
      ? {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: faqs.map((faq) => ({
            "@type": "Question",
            name: faq.question,
            acceptedAnswer: { "@type": "Answer", text: faq.answer },
          })),
        }
      : null;

  return (
    <article className="py-16 sm:py-24">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdHtml(breadcrumbJsonLd) }}
      />
      {articleJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLdHtml(articleJsonLd) }}
        />
      )}
      {faqJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLdHtml(faqJsonLd) }}
        />
      )}
      <Container className="max-w-2xl">
        <Link
          href="/articles"
          className="text-sm text-ink-soft hover:text-accent"
        >
          ← {t("back")}
        </Link>

        <p className="mt-6 text-xs uppercase tracking-wide text-ink-soft">
          <time dateTime={firstPublished}>{date}</time>
          {updated && (
            <>
              {" · "}
              {t("updatedOn")} <time dateTime={article.publishedAt}>{updated}</time>
            </>
          )}
        </p>
        <h1 className="mt-2 font-display text-3xl font-medium tracking-tight text-ink sm:text-4xl">
          {article.title}
        </h1>

        {article.sourceUrl && (
          <OutboundLinkParams>
            <p className="mt-2 text-sm text-ink-soft">
              {t("originallyPublishedOn")}{" "}
              <a
                href={article.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-accent hover:underline"
              >
                {new URL(article.sourceUrl).hostname.replace(/^www\./, "")}
              </a>
            </p>
          </OutboundLinkParams>
        )}

        {article.tags && article.tags.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {article.tags.map((tag) => (
              <span
                key={tag.id}
                className="rounded-full bg-accent-soft px-2.5 py-1 text-xs font-medium text-accent-strong"
              >
                {tag.name}
              </span>
            ))}
          </div>
        )}

        {article.coverImage && (
          <div className="relative mt-8 aspect-[16/9] w-full overflow-hidden rounded-lg">
            <Image
              src={strapiImageUrl(article.coverImage.url)}
              alt={article.coverImage.alternativeText ?? article.title}
              fill
              // The cover is the page's LCP element: load it first. Without
              // this it was lazy-loaded behind the body images React preloads,
              // and mobile LCP sat at 4-6 s. The column is max-w-2xl (672px).
              preload
              fetchPriority="high"
              sizes="(max-width: 720px) 100vw, 672px"
              className="object-cover"
            />
          </div>
        )}

        <OutboundLinkParams>
          <div className="prose mt-10 max-w-none prose-headings:font-display prose-headings:tracking-tight prose-a:no-underline hover:prose-a:underline">
            <ReactMarkdown
              remarkPlugins={[remarkGfm, [remarkAutoLink, { locale: locale as Locale, slug: article.slug }]]}
              components={{ p: MarkdownParagraph, a: MarkdownLink, img: MarkdownImage, table: MarkdownTable }}>
              {article.content}
            </ReactMarkdown>
          </div>
        </OutboundLinkParams>

        <ArticleServiceBox title={article.title} locale={locale as Locale} />

        {(pillar || relatedArticles.length > 0) && (
          <div className="mt-16 border-t border-line pt-10">
            {pillar && (
              <Link
                href={`/articles/${pillar.slug}`}
                data-internal-link="start-here"
                className="group block rounded-2xl border border-line bg-paper p-6 transition-colors hover:border-accent"
              >
                <p className="text-sm font-medium uppercase tracking-wide text-accent">{t("startHere")}</p>
                <p className="mt-2 font-display text-lg font-medium tracking-tight text-ink group-hover:text-accent">
                  {pillar.title}
                </p>
                {pillar.excerpt && <p className="mt-2 line-clamp-2 text-sm text-ink-soft">{pillar.excerpt}</p>}
              </Link>
            )}
            {relatedArticles.length > 0 && (
              <>
                <h2 className={`${pillar ? "mt-10" : ""} font-display text-xl font-medium tracking-tight text-ink`}>
                  {t("related")}
                </h2>
                <ul className="mt-6 space-y-4">
                  {relatedArticles.map((related) => (
                    <li key={related.id}>
                      <Link
                        href={`/articles/${related.slug}`}
                        data-internal-link="related"
                        className="text-accent hover:underline"
                      >
                        {related.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        )}
      </Container>
    </article>
  );
}
