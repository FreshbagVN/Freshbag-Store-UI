import "server-only";

/** Lifetime of every cached shared Storefront read (catalog, content, settings, categories, sitemap). */
export const CONTENT_TTL_SECONDS = 300;

export const STOREFRONT_TAGS = {
  catalog: "catalog",
  product: (itemId: number) => `product:${itemId}`,
  content: "content",
  settings: "settings",
  categories: "categories",
  sitemap: "sitemap",
} as const;

export type StorefrontConfig = { baseUrl: string; callerKey: string };

/**
 * Reads the server-only Storefront settings at call time (never at module load, so `next build` runs with no env).
 * Returns null when either value is missing or the base URL is not http(s).
 */
export function readStorefrontConfig(): StorefrontConfig | null {
  const rawBase = process.env.STOREFRONT_API_BASE_URL?.trim();
  const callerKey = process.env.STOREFRONT_WEB_CALLER_KEY?.trim();
  if (!rawBase || !callerKey) return null;
  try {
    const url = new URL(rawBase);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return { baseUrl: url.origin + url.pathname.replace(/\/+$/, ""), callerKey };
  } catch {
    return null;
  }
}
