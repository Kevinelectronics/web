/**
 * Builds the X (Twitter) post for a newly published article. Pure functions
 * with no Strapi imports, so `node scripts/x-post-preview.mjs` can run them
 * against real articles (Node strips the types).
 *
 * Text, in order of preference:
 *  1. The article's `xPost` field, written by hand (through the humanizer)
 *     when the drafts are prepared. Used as-is: `{url}` marks where the link
 *     goes, otherwise it's appended. Its @mentions are the only ones used.
 *  2. A template. Comparisons and listicles mention the vendors they cover,
 *     found from the official-site links in the body (see vendorDomains).
 */

export type ArticleForPost = {
  title: string;
  slug: string;
  locale: string;
  excerpt?: string | null;
  content?: string | null;
  xPost?: string | null;
  tags?: string[];
};

/** Domain → X handle, when a vendor's homepage doesn't link its account or links the wrong one. */
export const HANDLE_OVERRIDES: Record<string, string> = {};

/**
 * Domains that are never mentioned: active clients' competitors that Kevin
 * doesn't want to tag, or any vendor that asked not to be. Domain without www.
 */
export const NEVER_TAG: string[] = [];

/** Max @mentions in an automatic post. More than this reads as spam on X. */
export const MAX_MENTIONS = 4;

/** Links in the body that are references, not vendors. */
const NOT_VENDOR = [
  "kevinmeneses.com", "github.com", "githubusercontent.com", "gist.github.com", "medium.com", "dev.to",
  "youtube.com", "youtu.be", "google.com", "wikipedia.org", "x.com", "twitter.com", "linkedin.com",
  "reddit.com", "news.ycombinator.com", "stackoverflow.com", "npmjs.com", "pypi.org", "docs.python.org",
  "cloudinary.com", "res.cloudinary.com", "imgur.com", "archive.org", "arxiv.org", "producthunt.com",
  "g2.com", "capterra.com", "trustpilot.com", "w3.org", "mozilla.org", "developer.mozilla.org",
];

const COMPARISON_TITLE =
  /\b(vs\.?|versus|alternatives?|compared|comparison|best\s+\d+|\d+\s+best|top\s+\d+|\d+\s+(real\s+)?options)\b/i;

export function isComparison(a: ArticleForPost) {
  return COMPARISON_TITLE.test(a.title) || (a.tags ?? []).some((t) => /^comparison$/i.test(t));
}

export function articleUrl(a: ArticleForPost) {
  const utm = `utm_source=x&utm_medium=social&utm_campaign=${encodeURIComponent(a.slug)}`;
  return `https://kevinmeneses.com/${a.locale}/articles/${a.slug}?${utm}`;
}

function rootDomain(host: string) {
  const h = host.replace(/^www\./, "").toLowerCase();
  const parts = h.split(".");
  // keep "foo.co.uk"-style suffixes whole
  const twoLevel = parts.length > 2 && parts[parts.length - 2].length <= 3 && parts[parts.length - 1].length <= 3;
  return parts.slice(twoLevel ? -3 : -2).join(".");
}

function linkedDomains(content: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const m of content.matchAll(/\]\((https?:\/\/[^)\s]+)\)|href="(https?:\/\/[^"]+)"/g)) {
    const href = m[1] ?? m[2];
    let host: string;
    try {
      host = new URL(href).hostname;
    } catch {
      continue;
    }
    const domain = rootDomain(host);
    if (NOT_VENDOR.some((d) => domain === d || host === d || host.endsWith(`.${d}`))) continue;
    if (/\.(png|jpe?g|gif|webp|svg)$/i.test(href)) continue;
    if (!seen.has(domain)) {
      seen.add(domain);
      out.push(domain);
    }
  }
  return out;
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

function matchDomain(name: string, domains: string[]) {
  const n = norm(name);
  if (n.length < 2) return undefined;
  return domains.find((d) => {
    const label = norm(d.split(".")[0]);
    return label.length >= 3 && (n.includes(label) || label.includes(n));
  });
}

/**
 * The vendors an article compares, as linked domains, in ranking order.
 * Listicles: the numbered headings ("### 1. Decodo: ..."), each matched to
 * the official site it links. "A vs B" posts without numbered headings: the
 * linked sites whose name is in the title. Links to docs, blogs or tutorials
 * by others never count, because they aren't a heading or in the title.
 */
export function vendorDomains(content: string, title = ""): string[] {
  const domains = linkedDomains(content);
  const out: string[] = [];
  const add = (d?: string) => d && !out.includes(d) && out.push(d);
  for (const m of content.matchAll(/^#{2,4}\s+\d+[.)]\s+(.+)$/gm)) {
    add(matchDomain(m[1].split(/[:(\u2013\u2014]| - /)[0], domains));
  }
  if (out.length === 0) {
    for (const d of domains) if (norm(title).includes(norm(d.split(".")[0]))) add(d);
  }
  return out;
}

const NOT_A_HANDLE = new Set(["intent", "share", "home", "i", "search", "hashtag", "explore", "settings", "login", "signup", "tos", "privacy"]);

/**
 * The vendor's own X account among those its homepage links (footer icon).
 * Only a handle that looks like the vendor's name counts: homepages also
 * embed customers' and partners' tweets, and tagging the wrong account is
 * worse than tagging none. Missing ones go in HANDLE_OVERRIDES.
 */
export function handleFromHtml(html: string, domain: string): string | null {
  const label = norm(domain.split(".")[0]);
  const found = new Set<string>();
  for (const m of html.matchAll(/https?:\/\/(?:www\.|mobile\.)?(?:twitter|x)\.com\/(?:#!\/)?@?([A-Za-z0-9_]{1,15})(?=[/"'?#\s<&\\]|$)/g)) {
    if (!NOT_A_HANDLE.has(m[1].toLowerCase())) found.add(m[1]);
  }
  const looksLikeVendor = (h: string) => {
    const n = norm(h);
    if (n.includes(label) || label.includes(n)) return true;
    // shared 4+ letter chunk: "bird" in messagebird, "geonode" in geonodecom
    for (let i = 0; i + 4 <= label.length; i++) if (n.includes(label.slice(i, i + 4))) return true;
    return false;
  };
  return [...found].find(looksLikeVendor) ?? null;
}

/** X counts every link as 23 characters, and most emoji/CJK as 2. */
export function xLength(text: string) {
  const noUrls = text.replace(/https?:\/\/\S+/g, "x".repeat(23));
  let n = 0;
  for (const ch of noUrls) n += ch.codePointAt(0)! > 0x2fff ? 2 : 1;
  return n;
}

const LIMIT = 280;

function pick<T>(variants: T[], seed: string): T {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return variants[Math.abs(h) % variants.length];
}

function mentionLine(handles: string[], es: boolean, versus: boolean, more: boolean) {
  const at = handles.map((h) => `@${h}`);
  if (at.length === 0) return "";
  if (versus && at.length >= 2) return `${at.join(" vs ")}.`;
  if (at.length === 1) return es ? `Con ${at[0]}.` : `With ${at[0]}.`;
  const list = `${at.slice(0, -1).join(", ")} ${es ? "y" : "and"} ${at[at.length - 1]}`;
  if (!more) return es ? `Salen ${list}.` : `Covers ${list}.`;
  return es ? `Salen ${list}, entre otros.` : `Covers ${list}, plus a few more.`;
}

function fromTemplate(a: ArticleForPost, handles: string[]) {
  const es = a.locale === "es";
  const url = articleUrl(a);
  const title = a.title.trim();
  const excerpt = (a.excerpt ?? "").trim();

  if (isComparison(a)) {
    const lines = es
      ? pick([
          "Nueva comparativa: {title}\n\nLas pruebas las hice yo. Los números salen de mis ejecuciones, no de las landings de cada proveedor.",
          "Recién publicado: {title}\n\nLas mismas pruebas para todas las herramientas. Un par de resultados me sorprendieron.",
        ], a.slug)
      : pick([
          "New comparison up: {title}\n\nI ran the tests myself. The numbers are from my runs, not the vendors' landing pages.",
          "Just published: {title}\n\nSame tests for every tool. A couple of the results surprised me.",
        ], a.slug);
    const body = lines.replace("{title}", title);
    // Drop mentions from the end until it fits.
    for (let n = Math.min(handles.length, MAX_MENTIONS); n >= 0; n--) {
      const vendors = a.content ? vendorDomains(a.content, title).length : n;
      const mentions = mentionLine(handles.slice(0, n), es, /\b(vs\.?|versus)\b/i.test(title), vendors > n);
      const text = [body, mentions, url].filter(Boolean).join("\n\n");
      if (xLength(text) <= LIMIT) return text;
    }
    return `${title}\n\n${url}`;
  }

  const intro = es
    ? pick(["Nuevo en el blog: {title}", "Acabo de publicar: {title}"], a.slug)
    : pick(["New on the blog: {title}", "Wrote this one up: {title}"], a.slug);
  const head = intro.replace("{title}", title);
  const withExcerpt = [head, excerpt, url].filter(Boolean).join("\n\n");
  if (xLength(withExcerpt) <= LIMIT) return withExcerpt;
  return `${head}\n\n${url}`;
}

/**
 * The post text. `handles` are the vendors' X accounts, in order, already
 * resolved (see resolveHandles); ignored when the article has its own xPost.
 */
export function composePost(a: ArticleForPost, handles: string[] = []): string {
  const custom = a.xPost?.trim();
  if (custom) {
    const url = articleUrl(a);
    return custom.includes("{url}") ? custom.replace("{url}", url) : `${custom}\n\n${url}`;
  }
  return fromTemplate(a, isComparison(a) ? handles : []);
}

/**
 * Looks up the X account of each vendor linked in the body, from its
 * homepage. Vendors without one (or whose site blocks the fetch) are skipped.
 */
export async function resolveHandles(
  a: ArticleForPost,
  fetchHtml: (url: string) => Promise<string | null>,
): Promise<string[]> {
  if (a.xPost?.trim() || !isComparison(a) || !a.content) return [];
  const handles: string[] = [];
  for (const domain of vendorDomains(a.content, a.title)) {
    if (handles.length >= MAX_MENTIONS) break;
    if (NEVER_TAG.includes(domain)) continue;
    const handle = HANDLE_OVERRIDES[domain] ?? handleFromHtml((await fetchHtml(`https://${domain}`)) ?? "", domain);
    if (handle && !handles.some((h) => h.toLowerCase() === handle.toLowerCase())) handles.push(handle);
  }
  return handles;
}

/** fetch() with a timeout, for resolveHandles. */
export async function fetchHtml(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, {
      redirect: "follow",
      signal: AbortSignal.timeout(8000),
      headers: { "User-Agent": "Mozilla/5.0 (compatible; kevinmeneses.com link preview)" },
    });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  }
}
