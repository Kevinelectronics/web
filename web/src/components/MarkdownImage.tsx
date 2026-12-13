import type { ComponentProps } from "react";
import type { ExtraProps } from "react-markdown";

const CLOUDINARY_UPLOAD = "https://res.cloudinary.com/f8d8xtx1/image/upload/";

/**
 * Body images live on Cloudinary as the original PNGs. Ask Cloudinary for a
 * modern format at the article column's width (2x for retina screens) instead.
 */
function optimizedSrc(src: string): string {
  if (!src.startsWith(CLOUDINARY_UPLOAD)) return src;
  const rest = src.slice(CLOUDINARY_UPLOAD.length);
  // Already transformed by hand (e.g. "w_600/v123/..."): leave it alone.
  if (!/^v\d+\//.test(rest)) return src;
  return `${CLOUDINARY_UPLOAD}f_auto,q_auto,c_limit,w_1344/${rest}`;
}

/**
 * Images in the article body load lazily. A plain <img> without loading="lazy"
 * gets a <link rel="preload"> from React during SSR, so every chart and
 * screenshot competed with the cover image (the LCP element) for bandwidth.
 */
export default function MarkdownImage({ node, src, alt, ...props }: ComponentProps<"img"> & ExtraProps) {
  void node;
  const url = typeof src === "string" ? optimizedSrc(src) : src;
  // eslint-disable-next-line @next/next/no-img-element -- remote Markdown images have no known dimensions for next/image
  return <img {...props} src={url} alt={alt ?? ""} loading="lazy" decoding="async" />;
}
