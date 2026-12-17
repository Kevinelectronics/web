import type { Locale } from "@/i18n/routing";
import { LINK_TARGETS } from "@/content/internalLinks";

/**
 * Remark plugin: turns the first mention of a priority article's anchor
 * phrase (src/content/internalLinks.ts) into a link to that article.
 *
 * Rules, so it reads like a link a person would have added:
 * - one link per target article, at most MAX_LINKS per article;
 * - never to the article itself, nor to one the body already links to;
 * - only in running text (paragraphs, lists, quotes), never inside headings,
 *   tables, code or existing links;
 * - whole words only, longest phrase first ("SERP APIs" before "SERP API").
 */
const MAX_LINKS = 4;

// Minimal mdast shape: the plugin only reads type/value/url/children.
type MdNode = {
  type: string;
  value?: string;
  url?: string;
  children?: MdNode[];
  data?: Record<string, unknown>;
};

const SKIP = new Set(["heading", "table", "link", "linkReference", "code", "inlineCode", "html", "image", "definition"]);

type Matcher = { targetId: string; url: string; regex: RegExp; length: number };

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function collectUrls(node: MdNode, urls: Set<string>) {
  if (node.url) urls.add(node.url);
  node.children?.forEach((child) => collectUrls(child, urls));
}

/** Which article slug a link points at, for both relative and absolute URLs. */
function linkedSlug(url: string): string | undefined {
  return /\/articles\/([^/?#]+)/.exec(url)?.[1];
}

export function remarkAutoLink({ locale, slug }: { locale: Locale; slug: string }) {
  return (tree: MdNode) => {
    const existing = new Set<string>();
    collectUrls(tree, existing);
    const alreadyLinked = new Set([...existing].map(linkedSlug).filter(Boolean));

    const matchers: Matcher[] = [];
    for (const target of LINK_TARGETS) {
      const targetSlug = target.slugs[locale];
      if (!targetSlug || targetSlug === slug || alreadyLinked.has(targetSlug)) continue;
      for (const phrase of target.anchors[locale] ?? []) {
        matchers.push({
          targetId: target.id,
          url: `/${locale}/articles/${targetSlug}`,
          // Letters, digits, "-" and "_" on either side mean it's part of a
          // longer word or a slug: "API" must not match inside "APIs".
          regex: new RegExp(
            `(?<![\\p{L}\\p{N}_./-])${escapeRegExp(phrase)}(?![\\p{L}\\p{N}_-]|\\.\\p{L})`,
            target.caseSensitive ? "u" : "iu",
          ),
          length: phrase.length,
        });
      }
    }
    if (matchers.length === 0) return;

    const linkedTargets = new Set<string>();

    function nextMatch(text: string) {
      let best: { matcher: Matcher; index: number; match: string } | null = null;
      for (const matcher of matchers) {
        if (linkedTargets.has(matcher.targetId)) continue;
        const found = matcher.regex.exec(text);
        if (!found) continue;
        if (
          !best ||
          found.index < best.index ||
          (found.index === best.index && matcher.length > best.matcher.length)
        ) {
          best = { matcher, index: found.index, match: found[0] };
        }
      }
      return best;
    }

    function walk(node: MdNode) {
      if (!node.children || linkedTargets.size >= MAX_LINKS) return;
      const out: MdNode[] = [];
      for (const child of node.children) {
        if (child.type !== "text" || linkedTargets.size >= MAX_LINKS) {
          if (!SKIP.has(child.type)) walk(child);
          out.push(child);
          continue;
        }
        let rest = child.value ?? "";
        let found = nextMatch(rest);
        while (found && linkedTargets.size < MAX_LINKS) {
          const { matcher, index, match } = found;
          if (index > 0) out.push({ type: "text", value: rest.slice(0, index) });
          out.push({
            type: "link",
            url: matcher.url,
            children: [{ type: "text", value: match }],
            data: { hProperties: { "data-internal-link": "in-body" } },
          });
          linkedTargets.add(matcher.targetId);
          rest = rest.slice(index + match.length);
          found = nextMatch(rest);
        }
        if (rest) out.push({ type: "text", value: rest });
      }
      node.children = out;
    }

    walk(tree);
  };
}
