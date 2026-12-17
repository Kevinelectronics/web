import type { Locale } from "@/i18n/routing";

/**
 * Internal linking strategy (2026-12-16).
 *
 * Priority articles ("pillars") are the ones Search Console shows close to
 * page one with real demand (positions ~6-25, hundreds or thousands of
 * impressions). Every other article sends them links three ways:
 *
 * 1. In-body links: the first mention of one of a pillar's anchor phrases in
 *    an article's text becomes a link to it (src/lib/autoLink.ts). Contextual
 *    links with descriptive anchors are the ones Google weighs most.
 * 2. "Start here" box: articles in the same topic cluster show their pillar
 *    first in the related-articles block.
 * 3. Hub: the first page of /articles lists every pillar.
 *
 * Only self-canonical pages belong here. English Medium imports point their
 * canonical at Medium (isSyndicatedCopy), so links to them pass nothing to
 * kevinmeneses.com: a pillar with no `en` slug is Spanish-only on purpose.
 *
 * Revisit every few weeks with Search Console (OpenSEO
 * get_search_console_performance, dimensions page, positions 4-25): a pillar
 * that reaches the top 3 can give its slot to the next one.
 */

export type ClusterId =
  | "web-data"
  | "browser-agents"
  | "sandboxes"
  | "mcp"
  | "finance"
  | "llm-infra"
  | "comms";

export type LinkTarget = {
  id: string;
  cluster: ClusterId;
  slugs: Partial<Record<Locale, string>>;
  /**
   * Phrases that become a link to this article, tried longest first across
   * all targets. Matched case-insensitively on word boundaries unless
   * `caseSensitive` (for brand names that are also plain words).
   */
  anchors: Partial<Record<Locale, string[]>>;
  caseSensitive?: boolean;
};

export const LINK_TARGETS: LinkTarget[] = [
  {
    // 5.8k impressions at position 24; "proxy for scraping" 442 at 17.7.
    id: "proxies",
    cluster: "web-data",
    slugs: { en: "best-proxies-for-web-scraping", es: "mejores-proxies-para-web-scraping" },
    anchors: {
      en: ["proxies for web scraping", "proxy for web scraping", "proxy for scraping", "scraping proxies", "proxy providers", "proxy provider", "rotating proxies", "datacenter proxies"],
      es: ["proxies para web scraping", "proxy para web scraping", "proxies para scraping", "proveedores de proxies", "proveedor de proxies", "mejores proxies", "proxies rotativos", "proxies de centro de datos"],
    },
  },
  {
    id: "residential-proxies",
    cluster: "web-data",
    slugs: { en: "best-residential-proxies-ai-agents", es: "mejores-proxies-residenciales-agentes-ia" },
    anchors: {
      en: ["residential proxies", "residential proxy"],
      es: ["proxies residenciales", "proxy residencial"],
    },
  },
  {
    id: "scraping-apis",
    cluster: "web-data",
    slugs: { en: "5-best-web-scraping-apis-for-ai-agents-in-2026", es: "mejores-apis-web-scraping-agentes-ia-2026" },
    anchors: {
      en: ["web scraping APIs", "web scraping API", "scraping APIs", "scraping API"],
      es: ["APIs de web scraping", "API de web scraping", "APIs de scraping", "API de scraping"],
    },
  },
  {
    id: "web-search-apis",
    cluster: "web-data",
    slugs: { en: "best-web-search-apis-ai-agents-2026", es: "mejores-apis-busqueda-web-agentes-ia-2026" },
    anchors: {
      en: ["web search APIs", "web search API", "search APIs for AI agents"],
      es: ["APIs de búsqueda web", "API de búsqueda web"],
    },
  },
  {
    id: "serp-apis",
    cluster: "web-data",
    slugs: { en: "best-serp-apis-2026", es: "mejores-serp-apis-2026" },
    anchors: { en: ["SERP APIs", "SERP API"], es: ["SERP APIs", "SERP API"] },
  },
  {
    id: "reddit-api",
    cluster: "web-data",
    slugs: { en: "reddit-api-alternatives-2026", es: "alternativas-api-reddit-2026" },
    anchors: { en: ["Reddit API"], es: ["API de Reddit"] },
  },
  {
    // "browser use" 62 impressions at position 21.
    id: "browser-use",
    cluster: "browser-agents",
    slugs: { en: "browser-use-review-cloud-browser-ai-agents", es: "browser-use-review-navegador-nube-agentes-ia" },
    anchors: { en: ["Browser Use"], es: ["Browser Use"] },
    caseSensitive: true,
  },
  {
    // 2.6k impressions at position 8.8: one push from the top 5.
    id: "sandboxes",
    cluster: "sandboxes",
    slugs: { en: "best-ai-agent-sandboxes-2026", es: "mejores-sandboxes-agentes-ia-2026" },
    anchors: {
      en: ["AI agent sandboxes", "AI agent sandbox", "agent sandboxes", "code sandboxes", "AI sandboxes", "AI sandbox"],
      es: ["sandboxes para agentes de IA", "sandboxes para agentes", "sandbox para agentes", "sandboxes de código", "sandboxes de IA", "sandbox de IA", "mejores sandboxes"],
    },
  },
  {
    id: "mcp-servers",
    cluster: "mcp",
    slugs: { en: "best-mcp-servers", es: "mejores-servidores-mcp" },
    anchors: {
      en: ["best MCP servers", "MCP servers"],
      es: ["mejores servidores MCP", "servidores MCP"],
    },
  },
  {
    id: "financial-mcp",
    cluster: "finance",
    slugs: { en: "best-financial-data-mcp-servers", es: "mejores-servidores-mcp-datos-financieros" },
    anchors: {
      en: ["MCP servers for financial data", "financial data MCP servers", "financial data MCP server", "financial MCP servers"],
      es: ["servidores MCP de datos financieros", "servidor MCP de datos financieros", "MCP de datos financieros"],
    },
  },
  {
    id: "social-mcp",
    cluster: "mcp",
    slugs: { en: "best-social-media-mcp-servers-2026", es: "mejores-servidores-mcp-redes-sociales-2026" },
    anchors: {
      en: ["social media MCP servers", "social media MCP server", "social media MCP"],
      es: ["servidores MCP de redes sociales", "MCP de redes sociales"],
    },
  },
  {
    // English position 20, ~1k impressions.
    id: "backtesting",
    cluster: "finance",
    slugs: {
      en: "backtesting-python-7-trading-strategies-buy-and-hold",
      es: "backtesting-python-7-estrategias-de-trading-vs-buy-and-hold",
    },
    anchors: {
      en: ["backtesting in Python", "backtest trading strategies", "trading strategies", "backtesting"],
      es: ["backtesting en Python", "estrategias de trading", "backtesting"],
    },
  },
  {
    // Spanish only: the English version is a Medium import.
    id: "free-stock-api",
    cluster: "finance",
    slugs: { es: "api-bolsa-gratis" },
    anchors: { es: ["API de bolsa gratis", "APIs de bolsa gratis", "API bursátil gratis", "API de bolsa"] },
  },
  {
    // Top page of the site; Spanish only for the same reason.
    id: "claude-trading-skills",
    cluster: "finance",
    slugs: { es: "5-skills-de-claude-code-para-trading-algoritmico" },
    anchors: { es: ["trading algorítmico", "skills de Claude Code"] },
  },
  {
    id: "openai-alternatives",
    cluster: "llm-infra",
    slugs: { en: "openai-api-alternatives", es: "alternativas-api-openai" },
    anchors: {
      en: ["OpenAI API alternatives", "alternatives to the OpenAI API", "OpenAI API"],
      es: ["alternativas a la API de OpenAI", "alternativas a OpenAI", "API de OpenAI"],
    },
  },
  {
    id: "ai-gateways",
    cluster: "llm-infra",
    slugs: { en: "best-ai-gateways", es: "mejores-ai-gateways" },
    anchors: {
      en: ["AI gateways", "AI gateway", "LLM gateways", "LLM gateway"],
      es: ["AI gateways", "AI gateway", "gateways de LLM", "gateway de LLM"],
    },
  },
  {
    // 2.7k impressions at position 9, almost no clicks.
    id: "notifications",
    cluster: "comms",
    slugs: { en: "notification-infrastructure-apis-2026", es: "mejores-apis-infraestructura-notificaciones-2026" },
    anchors: {
      en: ["notification infrastructure", "notification APIs", "notification API", "notification platform", "notification system"],
      es: ["infraestructura de notificaciones", "APIs de notificaciones", "API de notificaciones", "plataforma de notificaciones", "sistema de notificaciones"],
    },
  },
  {
    id: "geospatial",
    cluster: "comms",
    slugs: { en: "best-geospatial-api", es: "mejores-apis-geoespaciales" },
    anchors: {
      en: ["geospatial APIs", "geospatial API", "geocoding APIs", "geocoding API"],
      es: ["APIs geoespaciales", "API geoespacial", "API de geocodificación"],
    },
  },
  {
    id: "voice-isolation",
    cluster: "comms",
    slugs: { en: "best-voice-isolation-apis-ai-agents", es: "mejores-apis-aislamiento-voz-agentes-ia" },
    anchors: { en: ["voice isolation"], es: ["aislamiento de voz"] },
  },
  {
    // Spanish only (the English version is a Medium import).
    id: "whatsapp-apis",
    cluster: "comms",
    slugs: { es: "7-mejores-apis-de-whatsapp-para-desarrolladores-2026" },
    anchors: { es: ["APIs de WhatsApp", "API de WhatsApp"] },
  },
  {
    id: "ocr",
    cluster: "comms",
    slugs: { es: "7-mejores-herramientas-de-ocr-con-ia-2026" },
    anchors: { es: ["herramientas de OCR", "OCR con IA"] },
  },
];

/**
 * Topic clusters, matched on the article slug (first match wins, so the more
 * specific ones go first). Tags in Strapi are too noisy to group by (70+
 * near-duplicates), slugs carry the topic reliably in both languages.
 */
export const CLUSTERS: { id: ClusterId; match: RegExp; pillar: Partial<Record<Locale, string>> }[] = [
  {
    id: "sandboxes",
    match: /sandbox/,
    pillar: { en: "sandboxes", es: "sandboxes" },
  },
  {
    id: "finance",
    match: /stock|bolsa|bursatil|eodhd|trading|backtest|portfolio|cartera|acciones|invest|sp500|s-p-500|options|opciones|intrinio|yahoo|finviz|financ|screener|sell-in-may|riskmodels|equity|alpha-vantage/,
    pillar: { en: "financial-mcp", es: "claude-trading-skills" },
  },
  {
    id: "web-data",
    match: /prox|scraping|serp|search-api|busqueda-web|reddit|decodo|research-assistant|investigacion-ia/,
    pillar: { en: "proxies", es: "proxies" },
  },
  {
    id: "browser-agents",
    match: /browser|navegador|gaffa|surfsky|invoices|facturas|ghost-access|verifiable|verificables/,
    pillar: { en: "browser-use", es: "browser-use" },
  },
  {
    id: "mcp",
    match: /mcp|context7|claude-code/,
    pillar: { en: "mcp-servers", es: "mcp-servers" },
  },
  {
    id: "llm-infra",
    match: /openai|openrouter|gateway|rate-limit|code-review|revision-codigo|github-repos|repos-github|geo-tools|visibilidad-ia/,
    pillar: { en: "openai-alternatives", es: "openai-alternatives" },
  },
  {
    id: "comms",
    match: /notification|notificaciones|twilio|sms|whatsapp|voice|voz|email|geospatial|geoespacial|ocr|n8n|postman|clay|social|redes-sociales|zernio|meeting|reuniones|receptionist|recepcionista/,
    pillar: { en: "notifications", es: "notifications" },
  },
];

export function clusterForSlug(slug: string): (typeof CLUSTERS)[number] | undefined {
  return CLUSTERS.find((cluster) => cluster.match.test(slug));
}

/** Slug of a cluster's pillar article in `locale`, if it has one there. */
export function pillarSlug(cluster: (typeof CLUSTERS)[number], locale: Locale): string | undefined {
  const targetId = cluster.pillar[locale];
  return LINK_TARGETS.find((target) => target.id === targetId)?.slugs[locale];
}

/**
 * Articles listed in the "Featured guides" hub on /articles, in order. The
 * cluster pillars plus other priority pages close to page one. Ids from
 * LINK_TARGETS; ones with no slug in a locale are skipped there.
 */
const HUB: string[] = [
  "sandboxes",
  "proxies",
  "notifications",
  "geospatial",
  "claude-trading-skills",
  "financial-mcp",
  "web-search-apis",
  "browser-use",
  "mcp-servers",
  "openai-alternatives",
  "whatsapp-apis",
];

/** Slugs for the hub on /articles in `locale`. */
export function pillarSlugs(locale: Locale): string[] {
  return HUB.map((id) => LINK_TARGETS.find((target) => target.id === id)?.slugs[locale]).filter(
    (slug): slug is string => Boolean(slug),
  );
}

/**
 * "Featured" articles: the ★ badge and the top of /articles (up to 5), and
 * the first 3 are the cards on the home and service pages. Picked by page
 * views in GA4 (all channels, 2026-09-17 to 2026-12-16), per locale, most
 * viewed first, self-canonical pages only (an English Medium import would
 * send that prominence to Medium).
 *
 * This replaces the "featured" checkbox in Strapi: ticking it there would
 * mean republishing the article, which resets publishedAt and shows an
 * "Updated" date on a page that didn't change. Refresh the list from GA4
 * (OpenSEO get_google_analytics_page_performance) every month or two.
 */
export const FEATURED: Record<Locale, string[]> = {
  en: [
    "best-geospatial-api", // 126 views
    "best-ai-agent-sandboxes-2026", // 116
    "best-proxies-for-web-scraping", // 92
    "backtesting-python-7-trading-strategies-buy-and-hold", // 90
    "best-github-repos-ai-agents", // 72
  ],
  es: [
    "5-skills-de-claude-code-para-trading-algoritmico", // 146 views
    "bot-de-trading-con-ia-usando-claude-y-eodhd", // 28
    "5-apis-de-automatizacion-de-navegador-para-agentes-de-ia", // 27
    "7-mejores-apis-de-whatsapp-para-desarrolladores-2026", // 25
    "funciones-claude-automatizar-analisis-bolsa", // 20
  ],
};
