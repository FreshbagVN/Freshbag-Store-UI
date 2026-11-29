import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/seo";
import { fetchPages, fetchSitemap } from "@/lib/storefront/api";
import { productPath } from "@/lib/storefront/slug";
import { dataOrNotFound } from "@/lib/storefront/unwrap";

// Built at request time from the edge (cached 300 s like the rest of the catalog); never at `next build`.
export const dynamic = "force-dynamic";

const iso = (value: string) => (Number.isFinite(Date.parse(value)) ? new Date(value).toISOString() : undefined);

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [map, pages] = await Promise.all([fetchSitemap().then(dataOrNotFound), fetchPages().then(dataOrNotFound)]);
  return [
    { url: absoluteUrl("/") },
    { url: absoluteUrl("/san-pham") },
    ...pages.map((p) => ({ url: absoluteUrl(`/${p.key}`), lastModified: iso(p.publishedUtc) })),
    ...map.categories.map((c) => ({ url: absoluteUrl(`/san-pham?cat=${encodeURIComponent(c.slug)}`), lastModified: iso(c.lastModifiedUtc) })),
    ...map.products.map((p) => ({ url: absoluteUrl(productPath(p.slug, p.itemId)), lastModified: iso(p.lastModifiedUtc) })),
  ];
}
