/**
 * Utilities for safely handling rich-text HTML in tyre descriptions.
 */

const ALLOWED_TAGS = new Set([
  "p",
  "br",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "strike",
  "h3",
  "h4",
  "ul",
  "ol",
  "li",
  "a",
  "blockquote",
  "div",
  "span",
  "img",
]);

/**
 * Strips potentially dangerous HTML tags/attributes while keeping safe formatting.
 */
export function sanitizeRichHtml(input: string): string {
  if (!input) return "";

  // Remove script/style/iframe/object/embed blocks entirely
  let clean = input
    .replace(/<(script|style|iframe|object|embed|svg|form)[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<(script|style|iframe|object|embed|svg|form)[^>]*\/?>/gi, "");

  // Strip event handlers (onclick, onload, onerror, etc.) and javascript: URIs
  clean = clean
    .replace(/\son\w+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/javascript\s*:/gi, "");

  // Filter tags to the allowlist and sanitize <a> attributes
  clean = clean.replace(/<\/?([a-zA-Z0-9-]+)([^>]*)>/g, (match, rawTag: string, attrs: string) => {
    const tag = rawTag.toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) return "";
    if (match.startsWith("</")) return `</${tag}>`;

    if (tag === "a") {
      const hrefMatch = attrs.match(/href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
      const href = (hrefMatch?.[1] || hrefMatch?.[2] || hrefMatch?.[3] || "").trim();
      const safeHref =
        href.startsWith("http://") || href.startsWith("https://") || href.startsWith("/") || href.startsWith("mailto:")
          ? href
          : "#";
      const targetAttr = safeHref.startsWith("http") ? ' target="_blank" rel="noopener noreferrer"' : "";
      return `<a href="${safeHref.replace(/"/g, "&quot;")}"${targetAttr}>`;
    }

    if (tag === "img") {
      const srcMatch = attrs.match(/src\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
      const src = (srcMatch?.[1] || srcMatch?.[2] || srcMatch?.[3] || "").trim();
      if (!src.startsWith("http://") && !src.startsWith("https://") && !src.startsWith("/")) {
        return "";
      }
      const altMatch = attrs.match(/alt\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
      const alt = (altMatch?.[1] || altMatch?.[2] || "").trim();
      const altAttr = alt ? ` alt="${alt.replace(/"/g, "&quot;")}"` : "";
      return `<img src="${src.replace(/"/g, "&quot;")}"${altAttr} />`;
    }

    if (tag === "br") return "<br />";
    return `<${tag}>`;
  });

  return clean.trim();
}

/**
 * Converts HTML to plain text (for SEO meta descriptions, JSON-LD, exports, etc.).
 */
export function stripHtmlTags(input?: string | null): string {
  if (!input) return "";
  return input
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/(p|div|li|h[1-6]|blockquote)>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Prepares a stored description (either legacy plain text or rich HTML) for HTML rendering.
 */
export function toDisplayHtml(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return "";
  const looksLikeHtml = /<(p|br|ul|ol|li|strong|b|em|i|u|h[1-6]|div|blockquote|a|img)\b/i.test(trimmed);
  if (looksLikeHtml) {
    return sanitizeRichHtml(trimmed);
  }
  // Legacy plain text: escape HTML chars and convert newlines to <br />
  return trimmed
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\n/g, "<br />");
}
