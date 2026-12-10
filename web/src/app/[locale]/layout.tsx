import type { Metadata } from "next";
import { Montserrat, Open_Sans } from "next/font/google";
import { NextIntlClientProvider, hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { siteUrl, googleAnalyticsId, socials, contactEmail } from "@/content/site";
import Header from "@/components/Header";
import ClickTracking from "@/components/ClickTracking";
import Footer from "@/components/Footer";
import "../globals.css";
import { jsonLdHtml } from "@/lib/seo";

// Montserrat for headings and figures, Open Sans for body text: clearer at
// small sizes than the previous serif/Geist pair.
const openSans = Open_Sans({
  variable: "--font-body",
  subsets: ["latin"],
});

const montserrat = Montserrat({
  variable: "--font-heading",
  subsets: ["latin"],
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "hero" });

  const title = `${t("name")} — ${t("role")}`;
  // The hero tagline runs ~185 chars, so search snippets get a shorter one.
  const description = t("metaDescription");

  return {
    metadataBase: new URL(siteUrl),
    title: { default: title, template: `%s — ${t("name")}` },
    description,
    openGraph: {
      type: "website",
      siteName: t("name"),
      title,
      description,
      locale: locale === "es" ? "es_ES" : "en_US",
      images: [{ url: "/photo.jpg", width: 1024, height: 1024, alt: t("name") }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ["/photo.jpg"],
    },
  };
}

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  // Without this next-intl reads the locale from request headers, which made
  // every page dynamic: Vercel rendered each visit (Fluid CPU at 90% of the
  // Hobby quota on 2026-12-09) instead of serving the cached HTML. Every
  // page under [locale] must call it too, before any next-intl API.
  setRequestLocale(locale);

  const t = await getTranslations({ locale, namespace: "hero" });
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Person",
        "@id": `${siteUrl}/#person`,
        name: t("name"),
        url: siteUrl,
        image: `${siteUrl}/photo.jpg`,
        jobTitle: t("role"),
        knowsAbout: [
          "B2B SaaS content writing",
          "SaaS copywriting",
          "Technical writing",
          "Developer marketing",
          "YouTube content creation",
          "LinkedIn content creation",
          "SEO",
          "APIs",
          "Python",
          "Marketing automation",
          "Email marketing automation",
          "Salesforce Marketing Cloud",
          "SAP Engagement Cloud (SAP Emarsys)",
          "SAP Marketing Cloud",
          "SAP Sales Cloud (C4C)",
          "SAP Service Cloud (C4C)",
          "SAP Customer Data Cloud",
          "CRM",
        ],
        hasCredential: [
          "SAP Certified Technology Associate: SAP Marketing Cloud Implementation",
          "SAP Certified Development Associate: SAP Customer Data Cloud",
          "SAP Certified Technology Associate: SAP Emarsys Customer Engagement Implementation",
          "SAP Certified Application Associate: SAP Sales Cloud 2111",
        ].map((name) => ({
          "@type": "EducationalOccupationalCredential",
          name,
          credentialCategory: "certification",
          recognizedBy: { "@type": "Organization", name: "SAP" },
        })),
        email: `mailto:${contactEmail}`,
        sameAs: [socials.linkedin, socials.medium, socials.youtube, socials.github],
      },
      {
        "@type": "ProfessionalService",
        "@id": `${siteUrl}/#service`,
        name: t("name"),
        url: siteUrl,
        image: `${siteUrl}/photo.jpg`,
        founder: { "@id": `${siteUrl}/#person` },
        areaServed: "Worldwide",
        sameAs: [socials.linkedin, socials.medium, socials.youtube, socials.github],
      },
    ],
  };

  return (
    <html
      lang={locale}
      className={`${openSans.variable} ${montserrat.variable} h-full antialiased`}
    >
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLdHtml(jsonLd) }}
        />
        {process.env.NODE_ENV === "production" && (
          <>
            <script
              async
              src={`https://www.googletagmanager.com/gtag/js?id=${googleAnalyticsId}`}
            />
            <script
              dangerouslySetInnerHTML={{
                __html: `window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
// Visiting any page with ?notrack=1 opts this browser out (Kevin's own
// visits); ?notrack=0 opts back in.
try {
  var nt = new URLSearchParams(location.search).get('notrack');
  if (nt === '1') localStorage.setItem('km_notrack', '1');
  if (nt === '0') localStorage.removeItem('km_notrack');
  if (localStorage.getItem('km_notrack') === '1') window['ga-disable-${googleAnalyticsId}'] = true;
} catch (e) {}
gtag('js', new Date());
gtag('config', '${googleAnalyticsId}');`,
              }}
            />
          </>
        )}
      </head>
      <body className="flex min-h-full flex-col bg-paper text-ink">
        <NextIntlClientProvider>
          <ClickTracking />
          <Header />
          <main className="flex-1">{children}</main>
          <Footer />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
