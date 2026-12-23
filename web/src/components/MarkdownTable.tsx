import type { ComponentProps } from "react";
import type { ExtraProps } from "react-markdown";

/**
 * Markdown tables (vendor comparisons) are wider than a phone screen. Without
 * a wrapper they stretched the whole page to ~630 px on a 375 px viewport, so
 * the article itself scrolled sideways. The wrapper scrolls the table alone.
 */
export default function MarkdownTable({ node, ...props }: ComponentProps<"table"> & ExtraProps) {
  void node;
  return (
    <div className="-mx-6 overflow-x-auto px-6 sm:mx-0 sm:px-0">
      <table {...props} />
    </div>
  );
}
