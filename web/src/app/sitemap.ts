import type { MetadataRoute } from "next";
import { routing } from "@/i18n/routing";
import { siteUrl } from "@/content/site";
import { getArticles, isSyndicatedCopy } from "@/lib/strapi";
import { serviceIds, serviceSlugs } from "@/content/services";

// Same as llms.txt: without it Vercel kept serving the sitemap built at the last
// deploy, and publishing (tag purge) never refreshed it (seen 2026-12-26).
export const revalidate = 86400;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = [];

  for (const locale of routing.locales) {
    entries.push(
      { url: `${siteUrl}/${locale}`, changeFrequency: "monthly", priority: 1 },
      {
        url: `${siteUrl}/${locale}/articles`,
        changeFrequency: "weekly",
        priority: 0.8,
      },
      { url: `${siteUrl}/${locale}/privacy`, changeFrequency: "yearly", priority: 0.1 },
    );

    for (const id of serviceIds) {
      entries.push({
        url: `${siteUrl}/${locale}/${serviceSlugs[id][locale]}`,
        changeFrequency: "monthly",
        priority: 0.9,
        alternates: {
          languages: {
            es: `${siteUrl}/es/${serviceSlugs[id].es}`,
            en: `${siteUrl}/en/${serviceSlugs[id].en}`,
          },
        },
      });
    }

    const articles = await getArticles(locale);
    for (const article of articles) {
      // Articles syndicated from elsewhere (Medium, ...) declare that source
      // as their canonical URL — listing them here too would tell Google to
      // index a page that itself says "the real one is over there". Spanish
      // translations of those posts are canonical here, so they stay in.
      if (isSyndicatedCopy(article, locale)) continue;

      entries.push({
        url: `${siteUrl}/${locale}/articles/${article.slug}`,
        lastModified: article.publishedAt,
        changeFrequency: "monthly",
        priority: 0.6,
      });
    }
  }

  return entries;
}
