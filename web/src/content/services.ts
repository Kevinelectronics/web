import type { Locale } from "@/i18n/routing";

/**
 * Service landing pages. Each one lives at /<locale>/<slug> with a slug
 * localized per language (it's the keyword the page targets). Copy lives in
 * messages/<locale>.json under `services.<id>`.
 */
/** Content services (articles, video, LinkedIn): the site's main offer. */
export const contentServiceIds = ["copywriting", "technical", "youtube", "linkedin", "demo", "automation", "comparisons"] as const;
/**
 * CRM and marketing automation consulting (SFMC, SAP CX). Same route as the
 * content services, but a different page layout and their own nav group.
 */
export const consultingServiceIds = ["martech", "sfmc", "sapcx"] as const;

export const serviceIds = [...contentServiceIds, ...consultingServiceIds] as const;
export type ServiceId = (typeof serviceIds)[number];
export type ConsultingServiceId = (typeof consultingServiceIds)[number];

export function isConsultingService(id: ServiceId): id is ConsultingServiceId {
  return (consultingServiceIds as readonly string[]).includes(id);
}

export const serviceSlugs: Record<ServiceId, Record<Locale, string>> = {
  copywriting: { es: "copywriter-saas-b2b", en: "b2b-saas-copywriter" },
  technical: { es: "redactor-tecnico-saas", en: "saas-technical-writer" },
  youtube: { es: "creacion-contenido-youtube-saas", en: "youtube-content-creation-saas" },
  linkedin: { es: "contenido-linkedin-b2b", en: "linkedin-ghostwriter" },
  demo: { es: "video-demo-saas", en: "saas-product-demo-video" },
  automation: { es: "automatizacion-contenidos-ia", en: "ai-content-automation" },
  comparisons: { es: "comparativas-saas", en: "saas-comparison-pages" },
  // Slugs are the target keywords (OpenSEO, 2026-12-07): "marketing automation
  // consultant" 110/mo US, KD 0; "salesforce marketing cloud consultant" 90/mo
  // + "sfmc consultant" 170/mo; SAP page targets sap emarsys / c4c / sales cloud.
  martech: { es: "consultor-automatizacion-marketing", en: "marketing-automation-consultant" },
  sfmc: { es: "consultor-salesforce-marketing-cloud", en: "salesforce-marketing-cloud-consultant" },
  sapcx: { es: "consultor-sap-cx", en: "sap-cx-consultant" },
};

/** Finds which service (and in which locale) a URL slug belongs to. */
export function findServiceBySlug(
  slug: string,
): { id: ServiceId; locale: Locale } | null {
  for (const id of serviceIds) {
    for (const [locale, localizedSlug] of Object.entries(serviceSlugs[id])) {
      if (localizedSlug === slug) return { id, locale: locale as Locale };
    }
  }
  return null;
}

export function servicePath(id: ServiceId, locale: Locale): string {
  return `/${serviceSlugs[id][locale]}`;
}
