import Image from "next/image";
import { useTranslations, useLocale } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { ArticleSummary } from "@/lib/strapi";
import { articleDate, strapiImageUrl } from "@/lib/strapi";

export default function ArticleCard({ article }: { article: ArticleSummary }) {
  const t = useTranslations("articles");
  const locale = useLocale();
  const date = new Date(articleDate(article)).toLocaleDateString(locale, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <Link
      href={`/articles/${article.slug}`}
      className="group flex flex-col gap-4 border-b border-line py-8 first:pt-0 sm:flex-row sm:gap-6"
    >
      {article.coverImage && (
        <div className="relative aspect-video w-full shrink-0 self-start overflow-hidden rounded-lg bg-accent-soft sm:w-56">
          <Image
            src={strapiImageUrl(article.coverImage.url)}
            alt={article.coverImage.alternativeText ?? article.title}
            fill
            sizes="(min-width: 640px) 224px, 100vw"
            className="object-cover"
          />
        </div>
      )}
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <time dateTime={articleDate(article)} className="text-xs uppercase tracking-wide text-ink-soft">
            {date}
          </time>
          {article.featured && (
            <span className="inline-flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-xs font-medium text-white">
              ★ {t("featured")}
            </span>
          )}
        </div>
        <h2 className="mt-2 font-display text-xl font-medium text-ink transition-colors group-hover:text-accent">
          {article.title}
        </h2>
        {article.excerpt && (
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">
            {article.excerpt}
          </p>
        )}
        {article.tags && article.tags.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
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
        <span className="mt-3 inline-block text-sm font-medium text-accent">
          {t("readMore")} →
        </span>
      </div>
    </Link>
  );
}
