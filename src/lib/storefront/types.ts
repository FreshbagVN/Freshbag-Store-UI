/**
 * Hand-written types of the Storefront edge's `/api/web/*` contract
 * (freshbag-platform `src/FreshbagData.Storefront/openapi/storefront.openapi.json`).
 * Only the web routes this site reads are typed here.
 */

/**
 * `messageParams` of an error detail. The edge passes only whitelisted values: `field` (camelCase JSON path such as
 * `phone`, `invoice.taxCode`, `lines[2].quantity`) for `ValidationFailed`, and `index`/`itemId`/`modelId` per line for
 * `OutOfStock`.
 */
export type ApiErrorDetailParams = {
  field?: string;
  index?: number;
  itemId?: number;
  modelId?: number;
  [key: string]: unknown;
};

export type ApiErrorDetail = { message?: string | null; messageParams?: ApiErrorDetailParams | null };

export type ApiError = {
  code?: string | null;
  message: string;
  messageParams?: Record<string, unknown> | null;
  details?: ApiErrorDetail[] | null;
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

/* ---- Checkout (`/api/web/checkout/quote`, `/api/web/orders`, `/api/web/orders/{code}/lookup`, `/api/web/admin-units`) ---- */

export type WebCartQuoteLineRequestDto = { itemId: number; modelId: number; quantity: number };

/** 1–50 lines (unique itemId+modelId pair, quantity 1–999), province `^\d{2}$`, ward `^\d{5}$`. */
export type WebCartQuoteRequestDto = { lines: WebCartQuoteLineRequestDto[]; provinceCode: string; wardCode: string };

/** Wire values of `WebCartQuoteLineDto.state`. */
export const QUOTE_LINE_STATES = ["Available", "OutOfStock", "NotSold"] as const;
export type WebQuoteLineState = (typeof QUOTE_LINE_STATES)[number];

export type WebCartQuoteLineDto = {
  itemId: number;
  modelId: number;
  quantity: number;
  name: string;
  variantName?: string | null;
  imageUrl?: string | null;
  unitPrice?: number | null;
  originalUnitPrice?: number | null;
  discountPercent?: number | null;
  lineTotal?: number | null;
  /** `Available`, `OutOfStock` or `NotSold` (typed as string: an unknown future value must not break the page). */
  state: WebQuoteLineState | (string & {});
};

/** When any line is not `Available`: `shippingFee`, `total`, `quoteToken` and `expiresUtc` are null (no error is set). */
export type WebCartQuoteDto = {
  lines: WebCartQuoteLineDto[];
  subtotal: number;
  shippingFee?: number | null;
  total?: number | null;
  quoteToken?: string | null;
  expiresUtc?: string | null;
};

/** Pins of the live privacy and terms pages (`version` + `contentHash`). Missing pins mean `accepted: false`. */
export type WebOrderConsentDto = {
  accepted: boolean;
  privacyVersion?: number | null;
  privacyContentHash?: string | null;
  termsVersion?: number | null;
  termsContentHash?: string | null;
};

export const INVOICE_BUYER_TYPES = ["Company", "Individual"] as const;
export type WebInvoiceBuyerType = (typeof INVOICE_BUYER_TYPES)[number];

/** Every field is required when an invoice is asked for. Tax code `^\d{10}(\d{3})?$`, buyerName ≤200, address ≤300, email ≤254. */
export type WebOrderInvoiceDto = {
  buyerType: WebInvoiceBuyerType;
  taxCode: string;
  buyerName: string;
  address: string;
  email: string;
};

/** Province/ward must equal the quoted ones (otherwise `PriceChanged`). Cash on delivery is implied. */
export type WebPlaceOrderRequestDto = {
  clientOrderKey: string;
  quoteToken: string;
  name: string;
  phone: string;
  provinceCode: string;
  wardCode: string;
  street: string;
  note?: string | null;
  consent: WebOrderConsentDto;
  invoice?: WebOrderInvoiceDto | null;
};

export type WebPlacedOrderDto = {
  code: string;
  status: string;
  statusLabel: string;
  subtotal: number;
  shippingFee: number;
  total: number;
  placedUtc: string;
};

export type WebOrderLookupRequestDto = { phone: string };

export type WebOrderLookupLineDto = { productName: string; variantName?: string | null; quantity: number; lineTotal: number };
export type WebOrderTimelineEntryDto = { status: string; label: string; atUtc: string };

export type WebOrderLookupDto = {
  code: string;
  status: string;
  statusLabel: string;
  placedUtc: string;
  items: WebOrderLookupLineDto[];
  subtotal: number;
  shippingFee: number;
  total: number;
  cancelReason?: string | null;
  cancelReasonLabel?: string | null;
  timeline: WebOrderTimelineEntryDto[];
};

export type WebAdminUnitDto = { code: string; name: string };
export type WebAdminUnitListDto = { units: WebAdminUnitDto[] };
