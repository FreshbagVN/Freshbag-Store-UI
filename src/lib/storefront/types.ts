/**
 * Hand-written types of the Storefront edge's `/api/web/*` contract
 * (freshbag-platform `src/FreshbagData.Storefront/openapi/storefront.openapi.json`).
 * Only the web routes this site reads are typed here.
 */

export type ApiError = {
  code?: string | null;
  message: string;
  messageParams?: Record<string, unknown> | null;
  details?: { message?: string | null; messageParams?: Record<string, unknown> | null }[] | null;
};

export type ApiEnvelope<T> = {
  data?: T | null;
  meta?: { status?: string | null; traceId?: string | null };
  error?: ApiError | null;
};

export type WebProductCardDto = {
  itemId: number;
  slug: string;
  name: string;
  thumbnail?: string | null;
  price: number;
  originalPrice?: number | null;
  discountPercent?: number | null;
  isNew: boolean;
  isBestseller: boolean;
  inStock: boolean;
};

export type WebCatalogPageDto = {
  items: WebProductCardDto[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

export type WebVariantOptionDto = { name: string; imageUrl?: string | null };
export type WebVariantAxisDto = { name: string; options: WebVariantOptionDto[] };

export type WebProductModelDto = {
  modelId: number;
  name: string;
  price: number;
  originalPrice?: number | null;
  discountPercent?: number | null;
  inStock: boolean;
  optionIndexes?: number[] | null;
  imageUrl?: string | null;
  sku?: string | null;
  weightGrams?: number | null;
  size?: string | null;
};

export type WebCategoryRefDto = { id: number; slug: string; name: string };

export type WebProductSpecsDto = {
  sku?: string | null;
  weightGrams?: number | null;
  size?: string | null;
  categories: WebCategoryRefDto[];
};

export type WebProductDetailDto = {
  itemId: number;
  slug: string;
  name: string;
  images: string[];
  description?: string | null;
  descriptionImages: string[];
  price: number;
  originalPrice?: number | null;
  discountPercent?: number | null;
  inStock: boolean;
  isNew: boolean;
  isBestseller: boolean;
  axes: WebVariantAxisDto[];
  models: WebProductModelDto[];
  specs: WebProductSpecsDto;
  breadcrumb: WebCategoryRefDto[];
  related: WebProductCardDto[];
  similar: WebProductCardDto[];
};

export type WebCategoryNodeDto = {
  id: number;
  slug: string;
  name: string;
  productCount: number;
  children: WebCategoryNodeDto[];
};

export type WebSitemapDto = {
  products: { itemId: number; slug: string; lastModifiedUtc: string }[];
  categories: { slug: string; lastModifiedUtc: string }[];
};

export type WebPageSummaryDto = { key: string; title: string; version: number; publishedUtc: string };

export type WebPageDto = {
  key: string;
  title: string;
  seoDescription: string;
  body: string;
  version: number;
  contentHash: string;
  publishedUtc: string;
};

export type WebHomeItemDto = {
  imageUrl?: string | null;
  title: string;
  text: string;
  linkUrl: string;
  linkLabel: string;
};

export type WebHomeSectionDto = {
  key: string;
  title?: string | null;
  version: number;
  publishedUtc: string;
  items: WebHomeItemDto[];
};

export type WebHomeDto = { sections: WebHomeSectionDto[] };

export type WebSiteSettingsDto = {
  hotline: string;
  zaloChatUrl: string;
  companyName: string;
  taxCode: string;
  address: string;
  email: string;
  legalRepresentative: string;
  businessRegistration: string;
  testBannerEnabled: boolean;
  testBannerText: string;
  version: number;
  publishedUtc: string;
};

/** `kind` is the core's `WebContentKind` name: `Page`, `HomeSection` or `SiteSettings`. */
export type WebContentPreviewDto = {
  kind: string;
  key: string;
  page?: WebPageDto | null;
  homeSection?: WebHomeSectionDto | null;
  settings?: WebSiteSettingsDto | null;
};

/** Listing wire values (exact lowercase). */
export const LISTING_VIEWS = ["new", "bestsellers", "sale"] as const;
export const LISTING_PRICES = ["lt50k", "50k-200k", "200k-500k", "500k-1m", "gte1m"] as const;
export const LISTING_SORTS = ["featured", "price-asc", "price-desc", "name-asc", "name-desc", "newest"] as const;
export type ListingView = (typeof LISTING_VIEWS)[number];
export type ListingPrice = (typeof LISTING_PRICES)[number];
export type ListingSort = (typeof LISTING_SORTS)[number];

/** Page keys of the core's fixed content catalog (route slug = key). */
export const PAGE_KEYS = [
  "gioi-thieu",
  "lien-he",
  "ban-hang-doanh-nghiep",
  "chinh-sach-van-chuyen",
  "chinh-sach-thanh-toan",
  "chinh-sach-bao-hanh",
  "chinh-sach-doi-tra",
  "chinh-sach-bao-mat",
  "dieu-khoan-su-dung",
] as const;
export type PageKey = (typeof PAGE_KEYS)[number];
