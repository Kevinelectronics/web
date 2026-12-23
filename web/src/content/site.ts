/**
 * Site-wide, non-translated content.
 * Replace these placeholders with your real data — no other file needs to change.
 */

export const socials = {
  linkedin: "https://www.linkedin.com/in/kevin-meneses-gonzalez/",
  medium: "https://medium.com/@kevinmenesesgonzalez",
  youtube: "https://www.youtube.com/@pythonia6131",
  github: "https://github.com/KevinElectronics",
};

/**
 * Path under /public. Drop your real photo at web/public/photo.jpg (or .png)
 * and update this path — until then the hero shows a monogram placeholder.
 */
export const profilePhoto: string | null = "/photo.jpg";

/**
 * Path under /public for a secondary, square/circle-cropped portrait used
 * as a small avatar (e.g. next to the closing CTA). Leave null to hide it.
 */
export const avatarPhoto: string | null = "/photo-avatar.jpg";

export type Company = {
  name: string;
  /** Optional path under /public, e.g. "/logos/acme.svg". Leave empty for a text badge. */
  logoUrl?: string;
  url?: string;
};

/**
 * Drop the matching image files into web/public/logos/ using these exact
 * filenames (any of .png/.svg/.webp — just update the extension below to
 * match what you drop in) and the logos will render automatically.
 */
export const companies: Company[] = [
  {
    name: "EODHD APIs",
    logoUrl: "/logos/eodhd.png",
    url: "https://eodhd.com",
  },
  {
    name: "Depot",
    logoUrl: "/logos/depot.png",
    url: "https://depot.dev",
  },
  {
    name: "Massive",
    logoUrl: "/logos/massive.png",
    url: "https://massive.com",
  },
  {
    name: "Intrinio",
    logoUrl: "/logos/intrinio.png",
    url: "https://intrinio.com",
  },
  {
    name: "ZenRows",
    logoUrl: "/logos/zenrows-wordmark.png",
    url: "https://www.zenrows.com",
  },
  {
    name: "Decodo",
    logoUrl: "/logos/decodo.png",
    url: "https://decodo.com",
  },
  {
    name: "IronPDF",
    logoUrl: "/logos/ironpdf.png",
    url: "https://ironpdf.com",
  },
  {
    name: "Bluehost",
    logoUrl: "/logos/bluehost.png",
    url: "https://www.bluehost.com",
  },
  {
    name: "Zernio",
    logoUrl: "/logos/zernio-wordmark.png",
    url: "https://zernio.com",
  },
  {
    name: "Mailtrap",
    logoUrl: "/logos/mailtrap.png",
    url: "https://mailtrap.io",
  },
  {
    name: "ScrapingBee",
    logoUrl: "/logos/scrapingbee.png",
    url: "https://www.scrapingbee.com",
  },
  {
    name: "Snowball Analytics",
    logoUrl: "/logos/snowball-analytics-logo.png",
    url: "https://snowball-analytics.com",
  },
  {
    name: "Financial Modeling Prep",
    logoUrl: "/logos/fmp.png",
    url: "https://site.financialmodelingprep.com",
  },
  {
    name: "Gologin",
    logoUrl: "/logos/gologin.png",
    url: "https://gologin.com",
  },
  {
    name: "Browser Use",
    logoUrl: "/logos/browser-use.png",
    url: "https://browser-use.com",
  },
  {
    name: "Context.dev",
    logoUrl: "/logos/context-dev.png",
    url: "https://www.context.dev",
  },
  {
    name: "Krisp",
    logoUrl: "/logos/krisp.png",
    url: "https://krisp.ai",
  },
  {
    name: "Unstract",
    logoUrl: "/logos/unstract.png",
    url: "https://unstract.com",
  },
  {
    name: "Staplit",
    logoUrl: "/logos/staplit.png",
    url: "https://staplit.com",
  },
];

// TODO: swap for a @kevinmeneses.com address once you set up email on the domain.
export const contactEmail = "kevinmenesesgonzalez@gmail.com";

export const strapiUrl =
  process.env.NEXT_PUBLIC_STRAPI_URL ?? "http://localhost:1337";

/** Canonical production origin, used to build absolute URLs for SEO metadata (sitemap, canonical, OG). */
export const siteUrl = "https://kevinmeneses.com";

/** Google Analytics 4 measurement ID. Measurement IDs are public by design (visible in every page's source). */
export const googleAnalyticsId = "G-YC8R1FQRGQ";

/** YouTube video ID featured on the homepage (from a youtu.be/<id> or youtube.com/watch?v=<id> URL). */
export const featuredVideoId = "4K0SXE7hz6w";
