import type { Metadata } from "next";
import Hero from "@/components/Hero";
import Metrics from "@/components/Metrics";
import Offerings from "@/components/Offerings";
import FeaturedArticles from "@/components/FeaturedArticles";
import Videos from "@/components/Videos";
import Process from "@/components/Process";
import WhyMe from "@/components/WhyMe";
import CompanyLogos from "@/components/CompanyLogos";
import CaseStudyMain from "@/components/CaseStudyMain";
import CaseStudies from "@/components/CaseStudies";
import ContentPackages from "@/components/ContentPackages";
import Talk from "@/components/Talk";
import Faq from "@/components/Faq";
import Journey from "@/components/Journey";
import { setRequestLocale } from "next-intl/server";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return {
    alternates: {
      canonical: `/${locale}`,
      languages: { es: "/es", en: "/en", "x-default": "/es" },
    },
  };
}

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <>
      <Hero />
      <Metrics />
      <CompanyLogos />
      <Offerings />
      <Journey />
      <FeaturedArticles />
      <Videos />
      <CaseStudyMain />
      <CaseStudies />
      <ContentPackages />
      <Process />
      <WhyMe />
      <Faq />
      <Talk />
    </>
  );
}
