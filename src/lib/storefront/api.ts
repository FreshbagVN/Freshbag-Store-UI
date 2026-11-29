import "server-only";
import { connection } from "next/server";
import { STOREFRONT_TAGS as TAGS } from "./config";
import { storefrontGet, type StorefrontResult } from "./client";
import { listingQuery, type ListingParams } from "./listing";
import type {
  WebCatalogPageDto,
  WebCategoryNodeDto,
  WebContentPreviewDto,
  WebHomeDto,
  WebPageDto,
  WebPageSummaryDto,
  WebProductDetailDto,
  WebSiteSettingsDto,
  WebSitemapDto,
} from "./types";

/*
 * Typed fetchers for pages, metadata routes and route handlers. Each first awaits `connection()` so a route that
 * reads the edge is always rendered at request time (the build never calls the API); the explicit fetch caching
 * below still applies.
 */

/** One listing page. A search (`q`) is per-visitor: no-store with the visitor IP; everything else is shared and cached. */
export async function fetchProducts(params: ListingParams, options: { clientIp?: string | null; pageSize?: number } = {}): Promise<StorefrontResult<WebCatalogPageDto>> {
  await connection();
  const query = listingQuery(params, options.pageSize);
  return params.q
    ? storefrontGet<WebCatalogPageDto>("/api/web/catalog/products", { cache: "no-store", clientIp: options.clientIp, query })
    : storefrontGet<WebCatalogPageDto>("/api/web/catalog/products", { cache: "cached", tags: [TAGS.catalog], query });
}

export async function fetchProduct(itemId: number): Promise<StorefrontResult<WebProductDetailDto>> {
  await connection();
  return storefrontGet<WebProductDetailDto>(`/api/web/catalog/products/${itemId}`, { cache: "cached", tags: [TAGS.catalog, TAGS.product(itemId)] });
}

/**
 * Product state for `proxy.ts` (slug, 410, 404). Per-visitor and uncached; does not await `connection()` because
 * proxy runs outside the render.
 */
export async function fetchProductState(itemId: number, clientIp: string | null): Promise<StorefrontResult<WebProductDetailDto>> {
  return storefrontGet<WebProductDetailDto>(`/api/web/catalog/products/${itemId}`, { cache: "no-store", clientIp });
}

export async function fetchCategories(): Promise<StorefrontResult<WebCategoryNodeDto[]>> {
  await connection();
  return storefrontGet<WebCategoryNodeDto[]>("/api/web/catalog/categories", { cache: "cached", tags: [TAGS.categories, TAGS.catalog] });
}

export async function fetchSitemap(): Promise<StorefrontResult<WebSitemapDto>> {
  await connection();
  return storefrontGet<WebSitemapDto>("/api/web/sitemap", { cache: "cached", tags: [TAGS.sitemap, TAGS.catalog] });
}

export async function fetchPages(): Promise<StorefrontResult<WebPageSummaryDto[]>> {
  await connection();
  return storefrontGet<WebPageSummaryDto[]>("/api/web/content/pages", { cache: "cached", tags: [TAGS.content] });
}

export async function fetchPage(key: string): Promise<StorefrontResult<WebPageDto>> {
  await connection();
  return storefrontGet<WebPageDto>(`/api/web/content/pages/${encodeURIComponent(key)}`, { cache: "cached", tags: [TAGS.content] });
}

export async function fetchHome(): Promise<StorefrontResult<WebHomeDto>> {
  await connection();
  return storefrontGet<WebHomeDto>("/api/web/content/home", { cache: "cached", tags: [TAGS.content] });
}

export async function fetchSettings(): Promise<StorefrontResult<WebSiteSettingsDto>> {
  await connection();
  return storefrontGet<WebSiteSettingsDto>("/api/web/content/settings", { cache: "cached", tags: [TAGS.settings, TAGS.content] });
}

/** A staff draft preview: never cached, per-visitor. */
export async function fetchPreview(token: string, clientIp: string | null): Promise<StorefrontResult<WebContentPreviewDto>> {
  await connection();
  return storefrontGet<WebContentPreviewDto>("/api/web/content/preview", { cache: "no-store", clientIp, query: { token } });
}
