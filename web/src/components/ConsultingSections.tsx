import { useLocale, useTranslations } from "next-intl";
import {
  HiArrowRight,
  HiCheck,
  HiOutlineAcademicCap,
  HiOutlineBriefcase,
  HiOutlineGlobeEuropeAfrica,
  HiOutlineWrenchScrewdriver,
} from "react-icons/hi2";
import type { Locale } from "@/i18n/routing";
import type { ConsultingServiceId } from "@/content/services";
import {
  caseFlows,
  heroHub,
  nodeLabel,
  nodes,
  pageCases,
  platformLogos,
  type CaseId,
  type NodeKey,
} from "@/content/consultingVisuals";
import Container from "./Container";

function NodeIcon({ node, className = "h-6 w-6" }: { node: NodeKey; className?: string }) {
  const { Icon, color } = nodes[node];
  return <Icon aria-hidden className={`${className} ${color}`} />;
}

/**
 * Hero visual: the main platform in the centre and the systems it connects
 * to around it, joined by dashed lines.
 */
export function ConsultingHeroHub({ id }: { id: ConsultingServiceId }) {
  const locale = useLocale() as Locale;
  const { center, orbit } = heroHub[id];
  const points = orbit.map((_, i) => {
    const angle = (i / orbit.length) * 2 * Math.PI - Math.PI / 2;
    return { x: 50 + 40 * Math.cos(angle), y: 50 + 40 * Math.sin(angle) };
  });

  return (
    <div className="relative mx-auto aspect-square w-full max-w-[420px]">
      <svg aria-hidden viewBox="0 0 100 100" className="absolute inset-0 h-full w-full">
        <circle cx="50" cy="50" r="40" fill="none" className="stroke-line" strokeWidth="0.3" />
        {points.map((p, i) => (
          <line
            key={i}
            x1="50"
            y1="50"
            x2={p.x}
            y2={p.y}
            className="stroke-accent/50"
            strokeWidth="0.4"
            strokeDasharray="1.5 1.5"
          />
        ))}
      </svg>

      <div className="absolute left-1/2 top-1/2 flex w-36 -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-2 rounded-3xl border border-line bg-paper p-4 text-center shadow-[0_20px_50px_-24px_rgba(15,26,51,0.45)]">
        <NodeIcon node={center} className="h-10 w-10" />
        <span className="text-sm font-semibold leading-tight text-ink">{nodeLabel(center, locale)}</span>
      </div>

      {orbit.map((node, i) => (
        <div
          key={node}
          className="absolute flex w-28 -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1.5"
          style={{ left: `${points[i].x}%`, top: `${points[i].y}%` }}
        >
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-line bg-paper shadow-sm">
            <NodeIcon node={node} />
          </span>
          <span className="text-center text-xs font-semibold leading-tight text-ink">
            {nodeLabel(node, locale)}
          </span>
        </div>
      ))}
    </div>
  );
}

/** Logo strip of the platforms each page covers. */
export function ConsultingLogos({ id }: { id: ConsultingServiceId }) {
  const t = useTranslations(`services.${id}`);
  const locale = useLocale() as Locale;

  return (
    <section className="border-t border-line py-10">
      <Container>
        <p className="text-center text-sm font-semibold uppercase tracking-wide text-ink-soft">
          {t("logosTitle")}
        </p>
        <ul className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {platformLogos[id].map((node) => (
            <li
              key={node}
              className="flex items-center gap-2 rounded-full border border-line bg-paper px-4 py-2"
            >
              <NodeIcon node={node} className="h-5 w-5" />
              <span className="text-sm font-medium text-ink">{nodeLabel(node, locale)}</span>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}

type Result = { value: string; label: string };
type Client = { sector: string; tag: string; scope: string };

/** Delivery results and anonymised international clients. */
export function ConsultingResults({ id }: { id: ConsultingServiceId }) {
  const t = useTranslations(`services.${id}.results`);
  const results = t.raw("items") as Result[];
  const clients = t.raw("clients") as Client[];

  return (
    <section className="border-t border-line bg-accent-soft/60 py-20">
      <Container>
        <p className="text-sm font-medium uppercase tracking-wide text-accent">{t("eyebrow")}</p>
        <h2 className="mt-2 max-w-2xl font-display text-2xl font-medium tracking-tight text-ink sm:text-3xl">
          {t("title")}
        </h2>

        <dl className="mt-10 grid grid-cols-2 gap-4 lg:grid-cols-6">
          {results.map((result) => (
            <div key={result.label} className="rounded-2xl border border-line bg-paper p-5">
              <dd className="font-display text-3xl font-medium text-accent">{result.value}</dd>
              <dt className="mt-2 text-sm leading-snug text-ink">{result.label}</dt>
            </div>
          ))}
        </dl>

        <p className="mt-14 flex items-center gap-2 text-base font-medium text-ink">
          <HiOutlineGlobeEuropeAfrica aria-hidden className="h-5 w-5 text-accent" />
          {t("clientsTitle")}
        </p>
        <p className="mt-1 text-sm text-ink-soft">{t("clientsNote")}</p>
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {clients.map((client) => (
            <li key={client.sector + client.scope} className="rounded-2xl border border-line bg-paper p-5">
              <p className="text-sm font-semibold text-ink">{client.sector}</p>
              <p className="mt-1 text-xs font-medium uppercase tracking-wide text-accent">{client.tag}</p>
              <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">{client.scope}</p>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}

type CaseText = { title: string; sector: string; challenge: string; did: string[]; result: string };

/** Integration case studies, each with a flow diagram of the systems involved. */
export function IntegrationCases({ id }: { id: ConsultingServiceId }) {
  const t = useTranslations("services.consultingCommon.cases");
  const page = useTranslations(`services.${id}`);
  const locale = useLocale() as Locale;

  return (
    <section className="border-t border-line py-20">
      <Container>
        <p className="text-sm font-medium uppercase tracking-wide text-accent">{t("eyebrow")}</p>
        <h2 className="mt-2 max-w-2xl font-display text-2xl font-medium tracking-tight text-ink sm:text-3xl">
          {page("casesTitle")}
        </h2>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-ink-soft">{page("casesSubtitle")}</p>

        <div className="mt-10 space-y-6">
          {pageCases[id].map((caseId: CaseId) => {
            const c = t.raw(`items.${caseId}`) as CaseText;
            const flow = caseFlows[caseId];
            return (
              <article key={caseId} className="rounded-3xl border border-line bg-paper p-6 sm:p-8">
                <p className="text-xs font-medium uppercase tracking-wide text-accent">{c.sector}</p>
                <h3 className="mt-2 font-display text-xl font-medium tracking-tight text-ink">{c.title}</h3>

                {/* Flow diagram */}
                <ol className="mt-6 flex flex-col items-stretch gap-2 rounded-2xl bg-accent-soft/60 p-4 lg:flex-row lg:items-center lg:justify-center lg:gap-0">
                  {flow.map((node, i) => (
                    <li key={node} className="flex flex-col items-center lg:flex-row">
                      <span className="flex min-w-[9rem] items-center gap-2 rounded-xl border border-line bg-paper px-3 py-2.5 shadow-sm">
                        <NodeIcon node={node} className="h-5 w-5 shrink-0" />
                        <span className="text-sm font-semibold leading-tight text-ink">{nodeLabel(node, locale)}</span>
                      </span>
                      {i < flow.length - 1 && (
                        <HiArrowRight aria-hidden className="my-1 h-4 w-4 rotate-90 text-accent lg:mx-2 lg:my-0 lg:rotate-0" />
                      )}
                    </li>
                  ))}
                </ol>

                <div className="mt-6 grid gap-6 lg:grid-cols-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-ink">{t("challengeLabel")}</p>
                    <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">{c.challenge}</p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-ink">{t("didLabel")}</p>
                    <ul className="mt-2 space-y-1.5">
                      {c.did.map((item) => (
                        <li key={item} className="flex items-start gap-2 text-[15px] leading-relaxed text-ink">
                          <HiCheck aria-hidden className="mt-1 h-3.5 w-3.5 shrink-0 text-accent" />
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded-2xl border border-line bg-accent-soft p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-accent">{t("resultLabel")}</p>
                    <p className="mt-2 text-[15px] font-medium leading-relaxed text-ink">{c.result}</p>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </Container>
    </section>
  );
}

type CapabilityGroup = { title: string; description: string; items: string[] };

/**
 * What I do on each platform, grouped by module. Specific module and feature
 * names on purpose: they're what buyers and AI answer engines look for.
 */
export function ConsultingCapabilities({ id }: { id: ConsultingServiceId }) {
  const t = useTranslations(`services.${id}.capabilities`);
  const groups = t.raw("groups") as CapabilityGroup[];

  return (
    <section className="border-t border-line py-20">
      <Container>
        <p className="text-sm font-medium uppercase tracking-wide text-accent">{t("eyebrow")}</p>
        <h2 className="mt-2 max-w-2xl font-display text-2xl font-medium tracking-tight text-ink sm:text-3xl">
          {t("title")}
        </h2>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-ink-soft">{t("subtitle")}</p>

        <div className="mt-10 grid gap-6 lg:grid-cols-2">
          {groups.map((group) => (
            <div key={group.title} className="rounded-2xl border border-line bg-paper p-6">
              <h3 className="font-display text-lg font-medium text-ink">{group.title}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">{group.description}</p>
              <ul className="mt-4 space-y-2.5">
                {group.items.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <span className="mt-0.5 flex h-4 w-4 flex-none items-center justify-center rounded-full bg-accent-soft text-accent">
                      <HiCheck size={10} />
                    </span>
                    <span className="text-[15px] leading-relaxed text-ink">{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}

/** Experience block per page: sectors, certifications and tools. No client names. */
export function ConsultingExperience({ id }: { id: ConsultingServiceId }) {
  const t = useTranslations(`services.${id}.experience`);
  const labels = useTranslations("services.consultingCommon.experience");
  const sectors = t.raw("sectors") as string[];
  const certifications = t.raw("certifications") as string[];
  const tools = t.raw("tools") as string[];

  const columns = [
    { title: labels("sectorsTitle"), items: sectors, Icon: HiOutlineBriefcase },
    { title: labels("certificationsTitle"), items: certifications, Icon: HiOutlineAcademicCap },
    { title: labels("toolsTitle"), items: tools, Icon: HiOutlineWrenchScrewdriver },
  ];

  return (
    <section id="experience" className="scroll-mt-16 border-t border-line py-20">
      <Container>
        <p className="text-sm font-medium uppercase tracking-wide text-accent">{labels("eyebrow")}</p>
        <h2 className="mt-2 max-w-2xl font-display text-2xl font-medium tracking-tight text-ink sm:text-3xl">
          {t("title")}
        </h2>
        <p className="mt-4 max-w-3xl text-base leading-relaxed text-ink-soft">{t("summary")}</p>

        <div className="mt-10 grid gap-6 lg:grid-cols-3">
          {columns.map(({ title, items, Icon }) => (
            <div key={title} className="rounded-2xl border border-line bg-paper p-6">
              <p className="flex items-center gap-2 text-base font-medium text-ink">
                <Icon aria-hidden className="h-5 w-5 text-accent" />
                {title}
              </p>
              <ul className="mt-4 space-y-2.5">
                {items.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <span className="mt-0.5 flex h-4 w-4 flex-none items-center justify-center rounded-full bg-accent-soft text-accent">
                      <HiCheck size={10} />
                    </span>
                    <span className="text-[15px] leading-relaxed text-ink">{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}

type SkillGroup = { title: string; items: string[] };

/**
 * Roles, methodology and techniques as plain tags: the terms recruiters and
 * HR teams search for, so the page matches how they describe the job.
 */
export function ConsultingSkills({ id }: { id: ConsultingServiceId }) {
  const t = useTranslations(`services.${id}.skills`);
  const groups = t.raw("groups") as SkillGroup[];

  return (
    <section className="border-t border-line py-20">
      <Container>
        <p className="text-sm font-medium uppercase tracking-wide text-accent">{t("eyebrow")}</p>
        <h2 className="mt-2 max-w-2xl font-display text-2xl font-medium tracking-tight text-ink sm:text-3xl">
          {t("title")}
        </h2>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-ink-soft">{t("subtitle")}</p>

        <div className="mt-10 grid gap-6 lg:grid-cols-3">
          {groups.map((group) => (
            <div key={group.title} className="rounded-2xl border border-line bg-paper p-6">
              <h3 className="font-display text-lg font-medium text-ink">{group.title}</h3>
              <ul className="mt-4 flex flex-wrap gap-2">
                {group.items.map((item) => (
                  <li
                    key={item}
                    className="rounded-full border border-line bg-accent-soft px-3 py-1.5 text-sm font-medium text-ink"
                  >
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}
