import { LISTING_PRICES, LISTING_SORTS, LISTING_VIEWS, type ListingPrice, type ListingSort, type ListingView } from "./types";

export const LISTING_PAGE_SIZE = 24;
const MAX_QUERY_LENGTH = 100;
const MAX_CATEGORIES = 20;
const MAX_PAGE = 10000;
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
/** The mockup's old sort values, kept so existing links still sort. */
const LEGACY_SORTS: Record<string, ListingSort> = { price_asc: "price-asc", price_desc: "price-desc", name_asc: "name-asc", name_desc: "name-desc" };

export type RawSearchParams = Record<string, string | string[] | undefined>;

/** Listing parameters that are valid on the wire; anything invalid has been dropped. */
export type ListingParams = {
  q: string;
  cat: string[];
  price: ListingPrice[];
  view: ListingView | null;
  sort: ListingSort | null;
  page: number;
};

const all = (value: string | string[] | undefined) => (value == null ? [] : Array.isArray(value) ? value : [value]);
const first = (value: string | string[] | undefined) => all(value)[0];
const unique = <T,>(values: T[]) => [...new Set(values)];

/** Sanitises `/san-pham` search params into API wire values (invalid values are dropped, never sent). */
export function sanitizeListingParams(raw: RawSearchParams): ListingParams {
  const q = (first(raw.q) ?? "").trim().slice(0, MAX_QUERY_LENGTH).trim();
  const cat = unique(all(raw.cat).map((c) => c.trim().toLowerCase()).filter((c) => c.length <= 100 && SLUG.test(c))).slice(0, MAX_CATEGORIES);
  const price = unique(all(raw.price).filter((p): p is ListingPrice => (LISTING_PRICES as readonly string[]).includes(p)));
  const rawView = first(raw.view);
  const view = rawView && (LISTING_VIEWS as readonly string[]).includes(rawView) ? (rawView as ListingView) : null;
  const rawSort = first(raw.sort);
  const sort = rawSort && (LISTING_SORTS as readonly string[]).includes(rawSort) ? (rawSort as ListingSort) : rawSort ? LEGACY_SORTS[rawSort] ?? null : null;
  const rawPage = first(raw.page);
  const parsedPage = rawPage != null && /^\d+$/.test(rawPage) ? Number(rawPage) : NaN;
  const page = Number.isSafeInteger(parsedPage) && parsedPage >= 1 && parsedPage <= MAX_PAGE ? parsedPage : 1;
  return { q, cat, price, view, sort, page };
}

/** The edge query for a listing call (page size fixed by the site). */
export function listingQuery(params: ListingParams, pageSize = LISTING_PAGE_SIZE) {
  return {
    q: params.q || undefined,
    cat: params.cat,
    price: params.price,
    view: params.view ?? undefined,
    sort: params.sort ?? undefined,
    page: params.page > 1 ? params.page : undefined,
    pageSize,
  };
}

/** The site URL for a listing state (`/san-pham?...`), used by pagination, filters and redirects. */
export function listingHref(params: Partial<ListingParams>, overrides: Partial<ListingParams> = {}): string {
  const merged = { ...params, ...overrides };
  const search = new URLSearchParams();
  for (const c of merged.cat ?? []) search.append("cat", c);
  for (const p of merged.price ?? []) search.append("price", p);
  if (merged.view) search.set("view", merged.view);
  if (merged.sort) search.set("sort", merged.sort);
  if (merged.q) search.set("q", merged.q);
  if (merged.page && merged.page > 1) search.set("page", String(merged.page));
  const text = search.toString();
  return text ? `/san-pham?${text}` : "/san-pham";
}
