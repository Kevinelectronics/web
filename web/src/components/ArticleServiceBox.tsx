import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { servicePath } from "@/content/services";

/**
 * Comparisons and listicles ("X vs Y", "Twilio alternatives", "7 best ...",
 * "5 mejores ...") read like the comparison pages vendors hire Kevin for.
 * The title is the signal: Strapi tags are too noisy to map (70+ near-duplicates).
 */
const COMPARISON_TITLE =
  /\bvs\.?\b|\balternatives\b|\balternativas\b|\bbest\b|\bmejor(es)?\b|\btop \d+|\bcompar/i;

export function articleServiceId(title: string): "comparisons" | "technical" {
  return COMPARISON_TITLE.test(title) ? "comparisons" : "technical";
}

/**
 * The articles bring the site's search traffic; the service pages, almost
 * none. This box at the end of every article links readers who build or sell
 * a product to the service that matches what they just read.
 */
export default async function ArticleServiceBox({ title, locale }: { title: string; locale: Locale }) {
  const id = articleServiceId(title);
  const t = await getTranslations({ locale, namespace: `articles.serviceBox.${id}` });

  return (
    <aside className="mt-16 rounded-2xl border border-line bg-paper p-6 sm:p-8">
      <p className="text-sm font-medium uppercase tracking-wide text-accent">{t("eyebrow")}</p>
      <p className="mt-2 font-display text-xl font-medium tracking-tight text-ink">{t("title")}</p>
      <p className="mt-3 text-ink-soft">{t("body")}</p>
      <Link
        href={servicePath(id, locale)}
        data-service-cta={id}
        className="mt-6 inline-block rounded-full bg-accent px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-accent-strong"
      >
        {t("cta")}
      </Link>
    </aside>
  );
}
