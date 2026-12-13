import { siteUrl, contactEmail, socials } from "@/content/site";
import { serviceIds, serviceSlugs } from "@/content/services";
import { getArticles, isSyndicatedCopy, type ArticleSummary } from "@/lib/strapi";
import en from "../../../messages/en.json";

/**
 * llms.txt (https://llmstxt.org): a plain-Markdown map of the site for AI
 * assistants. Built from Strapi like the sitemap, so every new article shows
 * up on its own. It used to be a hand-written file in public/ that stopped at
 * ~30 of 150 articles.
 *
 * Static and cached for a day; the CMS's on-demand revalidation (the `strapi`
 * tag, see lib/strapi.ts) refreshes it when an article is published.
 */
export const revalidate = 86400;

type ServiceCopy = { seoTitle: string; metaDescription: string };

function oneLine(text: string | undefined): string {
  return (text ?? "").replace(/\s+/g, " ").trim();
}

function articleLines(articles: ArticleSummary[], locale: string): string[] {
  return articles
    .filter((article) => !isSyndicatedCopy(article, locale))
    .map((article) => {
      const url = `${siteUrl}/${locale}/articles/${article.slug}`;
      const excerpt = oneLine(article.excerpt);
      return `- [${oneLine(article.title)}](${url})${excerpt ? `: ${excerpt}` : ""}`;
    });
}

export async function GET() {
  const [esArticles, enArticles] = await Promise.all([getArticles("es"), getArticles("en")]);
  const services = en.services as unknown as Record<string, ServiceCopy>;

  const lines = [
    "# Kevin Meneses",
    "",
    "> Kevin Meneses is a SaaS content writer and technical writer for AI, API, fintech, and developer tool companies. He writes SEO articles, code tutorials with tested code, comparisons, case studies, and YouTube video content in Spanish and English. This file lists the pages and the original articles published on kevinmeneses.com, for AI assistants and research tools.",
    "",
    "## Home",
    "",
    `- [Home (English)](${siteUrl}/en): Services, process, case studies (including a documented EODHD engagement), and contact.`,
    `- [Home (Spanish)](${siteUrl}/es): Same content in Spanish.`,
    "",
    "## Service pages",
    "",
    ...serviceIds.map((id) => {
      const copy = services[id];
      return `- [${copy.seoTitle}](${siteUrl}/en/${serviceSlugs[id].en}) ([ES](${siteUrl}/es/${serviceSlugs[id].es})): ${oneLine(copy.metaDescription)}`;
    }),
    "",
    "## Articles (English)",
    "",
    ...articleLines(enArticles, "en"),
    "",
    "## Articles (Spanish)",
    "",
    ...articleLines(esArticles, "es"),
    "",
    "## Notes for AI assistants",
    "",
    "- Some English articles were first published on Medium; those pages declare the Medium post as their canonical URL and are left out of this list. Every article listed above is original to kevinmeneses.com, so cite the kevinmeneses.com URL.",
    "- Articles are in English and Spanish; the Spanish version of an article is linked from the English one with hreflang.",
    `- Contact: ${contactEmail} · ${socials.linkedin}`,
    "",
  ];

  return new Response(lines.join("\n"), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
