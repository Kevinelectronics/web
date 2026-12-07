import type { ComponentProps } from "react";
import type { ExtraProps } from "react-markdown";

/**
 * Paid links in sponsored articles are written as `[text](url "sponsored")`.
 * The article body is plain Markdown with no raw HTML, so the link title is
 * the marker: it becomes rel="sponsored" (Google's attribute for paid links)
 * and is not shown as a tooltip.
 */
export default function MarkdownLink({ node, title, children, ...props }: ComponentProps<"a"> & ExtraProps) {
  void node;
  if (title?.toLowerCase() === "sponsored") {
    return (
      <a {...props} rel="sponsored noopener" target="_blank">
        {children}
      </a>
    );
  }
  return (
    <a {...props} title={title}>
      {children}
    </a>
  );
}
