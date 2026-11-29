import { absoluteUrl } from "@/lib/seo";

export const GUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CONTENT_IMAGE_PATH = /^\/api\/web\/content\/images\/([^/?#]+)$/;

/**
 * Turns an image URL from the edge into one the browser can load: a content image
 * (`/api/web/content/images/{guid}`, which needs the caller key) becomes the site's `/media/{guid}` proxy, an
 * absolute http(s) URL (Shopee) passes through, anything else is null.
 */
export function resolveContentImage(url: string | null | undefined): string | null {
  if (!url) return null;
  const value = url.trim();
  const content = CONTENT_IMAGE_PATH.exec(value);
  if (content) return GUID_PATTERN.test(content[1]) ? `/media/${content[1].toLowerCase()}` : null;
  if (/^https?:\/\//i.test(value)) {
    try {
      const parsed = new URL(value);
      return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed.toString() : null;
    } catch {
      return null;
    }
  }
  return null;
}

/** Same as {@link resolveContentImage} but always absolute (OG images, JSON-LD). */
export function resolveContentImageAbsolute(url: string | null | undefined): string | null {
  const resolved = resolveContentImage(url);
  return resolved ? absoluteUrl(resolved) : null;
}
