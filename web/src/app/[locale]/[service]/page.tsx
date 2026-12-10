import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing, type Locale } from "@/i18n/routing";
import { siteUrl } from "@/content/site";
import {
  findServiceBySlug,
  isConsultingService,
  serviceIds,
  serviceSlugs,
  type ServiceId,
} from "@/content/services";
import {
  OtherServices,
  ServiceHero,
  ServiceFeedback,
  ServiceIncluded,
  ServiceProblem,
} from "@/components/ServiceSections";
import CompanyLogos from "@/components/CompanyLogos";
import FounderJourney from "@/components/FounderJourney";
import CaseStudyMain from "@/components/CaseStudyMain";
import FeaturedArticles from "@/components/FeaturedArticles";
import Videos from "@/components/Videos";
import ContentPackages from "@/components/ContentPackages";
import Faq, { type FaqItem } from "@/components/Faq";
import Talk from "@/components/Talk";
import {
  DemoPackages,
  DemoReelSection,
  DemoUseCases,
  demoVideo,
} from "@/components/DemoVideoSections";
import { PublishSystem, RadarSystem } from "@/components/AutomationSections";
import {
  ComparisonExamples,
  ComparisonFormats,
  ComparisonProcess,
  comparisonExamples,
} from "@/components/ComparisonSections";
import {
  ConsultingCapabilities,
  ConsultingExperience,
  ConsultingLogos,
  ConsultingResults,
  ConsultingSkills,
  IntegrationCases,
} from "@/components/ConsultingSections";
import { jsonLdHtml } from "@/lib/seo";

type Params = Promise<{ locale: string; service: string }>;

export function generateStaticParams() {
  return routing.locales.flatMap((locale) =>
    serviceIds.map((id) => ({ locale, service: serviceSlugs[id][locale] })),
  );
}

function resolve(locale: string, slug: string): ServiceId | null {
  const match = findServiceBySlug(slug);
  if (!match) return null;
  // The locale switcher keeps the path as-is, so /en/<es-slug> can happen:
  // send it to the same service under this locale's own slug.
  if (match.locale !== locale) {
    permanentRedirect(`/${locale}/${serviceSlugs[match.id][locale as Locale]}`);
  }
  return match.id;
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, service } = await params;
  const id = resolve(locale, service);
  if (!id) return {};

  const t = await getTranslations({ locale, namespace: `services.${id}` });
  const hero = await getTranslations({ locale, namespace: "hero" });
  const title = t("seoTitle");
  const description = t("metaDescription");
  const path = `/${locale}/${serviceSlugs[id][locale as Locale]}`;
  // A page-level openGraph/twitter object replaces the layout's wholesale, so
  // the shared image and site fields have to be repeated here.
  const image = { url: "/photo.jpg", width: 1024, height: 1024, alt: hero("name") };

  return {
    title: { absolute: title },
    description,
    alternates: {
      canonical: path,
      languages: {
        es: `/es/${serviceSlugs[id].es}`,
        en: `/en/${serviceSlugs[id].en}`,
        "x-default": `/es/${serviceSlugs[id].es}`,
      },
    },
    openGraph: {
      type: "website",
      siteName: hero("name"),
      title,
      description,
      url: path,
      locale: locale === "es" ? "es_ES" : "en_US",
      images: [image],
    },
    twitter: { card: "summary_large_image", title, description, images: [image.url] },
  };
}

export default async function ServicePage({ params }: { params: Params }) {
  const { locale, service } = await params;
  setRequestLocale(locale);
  const id = resolve(locale, service);
  if (!id) notFound();

  const t = await getTranslations({ locale, namespace: `services.${id}` });
  const common = await getTranslations({ locale, namespace: "services.common" });
  const url = `${siteUrl}/${locale}/${serviceSlugs[id][locale as Locale]}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Service",
        name: t("name"),
        serviceType: t("eyebrow"),
        description: t("metaDescription"),
        url,
        provider: { "@id": `${siteUrl}/#person` },
        areaServed: "Worldwide",
        ...(isConsultingService(id) ? { audience: { "@type": "BusinessAudience", name: t("audience") } } : {}),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: common("home"), item: `${siteUrl}/${locale}` },
          { "@type": "ListItem", position: 2, name: t("name"), item: url },
        ],
      },
      ...(id === "demo"
        ? [
            {
              "@type": "VideoObject",
              name: t("reel.videoTitle"),
              description: t("reel.subtitle"),
              thumbnailUrl: `${siteUrl}${demoVideo.poster}`,
              contentUrl: `${siteUrl}${demoVideo.src}`,
              uploadDate: demoVideo.uploadDate,
              duration: demoVideo.duration,
              creator: { "@id": `${siteUrl}/#person` },
            },
          ]
        : []),
      ...(id === "comparisons"
        ? [
            {
              "@type": "ItemList",
              name: t("examples.title"),
              itemListElement: (t.raw("examples.items") as { title: string }[]).map((item, index) => ({
                "@type": "ListItem",
                position: index + 1,
                name: item.title,
                url: `${siteUrl}/${locale}/articles/${comparisonExamples[index].slug[locale as Locale]}`,
              })),
            },
          ]
        : []),
    ],
  };

  const faq = (
    <Faq
      eyebrow={common("faqEyebrow")}
      title={common("faqTitle")}
      items={t.raw("faq") as FaqItem[]}
    />
  );

  // CRM / marketing automation consulting: its own layout, without the
  // content-service blocks (logos, articles, case study, content packages).
  if (isConsultingService(id)) {
    return (
      <>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLdHtml(jsonLd) }}
        />
        <ServiceHero id={id} />
        <ConsultingLogos id={id} />
        <ConsultingResults id={id} />
        <ServiceProblem id={id} />
        <ConsultingCapabilities id={id} />
        <IntegrationCases id={id} />
        <FounderJourney id={id} />
        <ConsultingExperience id={id} />
        {t.has("skills") && <ConsultingSkills id={id} />}
        <ServiceIncluded id={id} />
        {faq}
        <OtherServices current={id} />
        <Talk namespace={`services.${id}.talk`} />
      </>
    );
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdHtml(jsonLd) }}
      />
      <ServiceHero id={id} />
      {id === "youtube" && <Videos bare />}
      {id === "demo" && <DemoReelSection />}
      <CompanyLogos />
      <ServiceProblem id={id}>{id === "comparisons" && <ComparisonProcess />}</ServiceProblem>
      {id === "demo" && <DemoUseCases />}
      {id === "comparisons" && (
        <>
          <ComparisonFormats />
          <ComparisonExamples />
        </>
      )}
      {id === "automation" && (
        <>
          <RadarSystem />
          <PublishSystem />
        </>
      )}
      <FounderJourney id={id} />
      <ServiceIncluded id={id} />
      {id !== "automation" && <ServiceFeedback />}
      {id !== "youtube" && id !== "demo" && id !== "automation" && id !== "comparisons" && (
        <FeaturedArticles />
      )}
      {id !== "automation" && <CaseStudyMain />}
      {id === "demo" ? (
        <DemoPackages />
      ) : (
        id !== "automation" && <ContentPackages ctaHref="#contact" />
      )}
      {faq}
      <OtherServices current={id} />
      <Talk />
    </>
  );
}
