/*
 * Fixtures of the Storefront `/api/web/*` contract, shared by the vitest specs and `scripts/mock-storefront.mjs`
 * (Node strips the types). Keep this file free of runtime imports and non-erasable TypeScript syntax.
 */
import type {
  ApiEnvelope,
  ApiErrorDetail,
  WebAdminUnitDto,
  WebAdminUnitListDto,
  WebCartQuoteDto,
  WebCartQuoteLineDto,
  WebCartQuoteRequestDto,
  WebOrderLookupDto,
  WebPlacedOrderDto,
  WebPlaceOrderRequestDto,
  WebCatalogPageDto,
  WebCategoryNodeDto,
  WebContentPreviewDto,
  WebHomeDto,
  WebPageDto,
  WebPageSummaryDto,
  WebProductCardDto,
  WebProductDetailDto,
  WebSiteSettingsDto,
  WebSitemapDto,
} from "../types";

export const IDS = { ok: 123, outOfStock: 124, gone: 777, unavailable: 888, notFound: 999, outage: 503 };
export const IMAGE_GUID = "3f2504e0-4f89-41d3-9a0c-0305e82c3301";
export const BROKEN_IMAGE_GUID = "3f2504e0-4f89-41d3-9a0c-0305e82c3302";
export const PREVIEW_TOKENS = { page: "t", home: "h", settings: "s" };
export const MISSING_PAGE_KEY = "dieu-khoan-su-dung";
/** A 1×1 transparent PNG. */
export const PNG_BASE64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";
const PUBLISHED = "2026-11-20T03:00:00Z";
const contentImage = `/api/web/content/images/${IMAGE_GUID}`;
const shopee = (n: number) => `https://cf.shopee.vn/file/fixture-${n}`;

export function ok<T>(data: T): ApiEnvelope<T> {
  return { data, meta: { status: "200", traceId: "fixture" }, error: null };
}
export function fail(code: string, message = "fixture error", details?: ApiErrorDetail[]): ApiEnvelope<never> {
  return { data: null, meta: { status: "200", traceId: "fixture" }, error: details ? { code, message, details } : { code, message } };
}

export function card(itemId: number, overrides: Partial<WebProductCardDto> = {}): WebProductCardDto {
  return { itemId, slug: `balo-mau-${itemId}`, name: `Balo mẫu ${itemId}`, thumbnail: shopee(itemId), price: 150000 + itemId, originalPrice: null, discountPercent: null, isNew: false, isBestseller: false, inStock: true, ...overrides };
}

export const CARDS: WebProductCardDto[] = [
  card(IDS.ok, { slug: "balo-x", name: "Balo X", originalPrice: 200000, price: 150000, discountPercent: 25, isNew: true }),
  card(IDS.outOfStock, { slug: "balo-het-hang", name: "Balo hết hàng", inStock: false }),
  ...Array.from({ length: 28 }, (_, i) => card(1000 + i)),
];

export function catalogPage(page: number, pageSize: number, items: WebProductCardDto[] = CARDS): WebCatalogPageDto {
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  return { items: items.slice((page - 1) * pageSize, page * pageSize), totalCount: items.length, page, pageSize, totalPages };
}

export const CATEGORIES: WebCategoryNodeDto[] = [
  { id: 1, slug: "balo", name: "Balo", productCount: 20, children: [{ id: 11, slug: "balo-laptop", name: "Balo laptop", productCount: 8, children: [] }] },
  { id: 2, slug: "tui-deo-cheo", name: "Túi đeo chéo", productCount: 10, children: [] },
  { id: 3, slug: "vali", name: "Vali", productCount: 0, children: [] },
];

const baseDetail: WebProductDetailDto = {
  itemId: IDS.ok,
  slug: "balo-x",
  name: "Balo X",
  images: [shopee(1), shopee(2)],
  description: "Balo X gọn nhẹ.\nNgăn laptop 15 inch.",
  descriptionImages: [],
  price: 150000,
  originalPrice: 200000,
  discountPercent: 25,
  inStock: true,
  isNew: true,
  isBestseller: false,
  axes: [
    { name: "Màu", options: [{ name: "Đen", imageUrl: shopee(10) }, { name: "Kem", imageUrl: shopee(11) }] },
    { name: "Size", options: [{ name: "M" }, { name: "L" }] },
  ],
  models: [
    { modelId: 1, name: "Đen,M", price: 150000, originalPrice: 200000, discountPercent: 25, inStock: true, optionIndexes: [0, 0], sku: "BX-DEN-M", weightGrams: 600, size: "30×20×10 cm" },
    { modelId: 2, name: "Đen,L", price: 170000, originalPrice: null, discountPercent: null, inStock: false, optionIndexes: [0, 1], sku: "BX-DEN-L" },
    { modelId: 3, name: "Kem,M", price: 150000, originalPrice: 200000, discountPercent: 25, inStock: true, optionIndexes: [1, 0], sku: "BX-KEM-M" },
    { modelId: 4, name: "Kem,L", price: 170000, originalPrice: null, discountPercent: null, inStock: false, optionIndexes: [1, 1], sku: "BX-KEM-L" },
  ],
  specs: { sku: "BX", weightGrams: 600, size: "30×20×10 cm", categories: [{ id: 1, slug: "balo", name: "Balo" }] },
  breadcrumb: [{ id: 1, slug: "balo", name: "Balo" }],
  related: [card(1001), card(1002)],
  similar: [card(1003)],
};

export const DETAILS: Record<number, WebProductDetailDto> = {
  [IDS.ok]: baseDetail,
  [IDS.outOfStock]: {
    ...baseDetail,
    itemId: IDS.outOfStock,
    slug: "balo-het-hang",
    name: "Balo hết hàng",
    inStock: false,
    models: baseDetail.models.map((m) => ({ ...m, modelId: m.modelId + 10, inStock: false })),
  },
};

/** Business code the edge answers for an item id (at HTTP 200), or null when it has a detail. */
export function productCode(itemId: number): string | null {
  if (DETAILS[itemId]) return null;
  if (itemId === IDS.gone) return "WebProductNoLongerAvailable";
  if (itemId === IDS.unavailable) return "WebProductUnavailable";
  return "WebProductNotFound";
}

const PAGE_TITLES: Record<string, string> = {
  "gioi-thieu": "Giới thiệu Freshbag",
  "lien-he": "Liên hệ",
  "ban-hang-doanh-nghiep": "Bán hàng doanh nghiệp",
  "chinh-sach-van-chuyen": "Chính sách vận chuyển",
  "chinh-sach-thanh-toan": "Chính sách thanh toán",
  "chinh-sach-bao-hanh": "Chính sách bảo hành",
  "chinh-sach-doi-tra": "Chính sách đổi trả",
  "chinh-sach-bao-mat": "Chính sách bảo mật",
};

export function page(key: string): WebPageDto | null {
  const title = PAGE_TITLES[key];
  if (!title) return null;
  return {
    key,
    title,
    seoDescription: `${title} tại Freshbag.`,
    body: `## ${title}\n\nNội dung **${title}**.\n\n- Thanh toán khi nhận hàng (COD)\n- Phí vận chuyển theo biểu phí SPX\n\n| Mục | Chi tiết |\n|---|---|\n| Đổi trả | 7 ngày |\n\n<script>alert(1)</script>`,
    version: 1,
    contentHash: `hash-${key}`,
    publishedUtc: PUBLISHED,
  };
}

export const PAGES: WebPageSummaryDto[] = Object.keys(PAGE_TITLES).map((key) => ({ key, title: PAGE_TITLES[key], version: 1, publishedUtc: PUBLISHED }));

export const HOME: WebHomeDto = {
  sections: [
    { key: "hero", title: null, version: 1, publishedUtc: PUBLISHED, items: [{ imageUrl: contentImage, title: "Balo cho mỗi ngày", text: "Gọn nhẹ, bền đẹp.", linkUrl: "/san-pham", linkLabel: "Khám phá ngay" }] },
    { key: "promo-tiles", title: null, version: 1, publishedUtc: PUBLISHED, items: [{ imageUrl: contentImage, title: "Hàng mới", text: "THÊM LỰA CHỌN MỖI NGÀY", linkUrl: "/san-pham?view=new", linkLabel: "XEM THÊM" }] },
    { key: "lookbook", title: "FRESHBAG LOOKBOOK", version: 1, publishedUtc: PUBLISHED, items: [{ imageUrl: contentImage, title: "Gọn nhẹ & tinh tế", text: "Bộ sưu tập mới", linkUrl: "/san-pham?view=new", linkLabel: "Xem bộ sưu tập" }] },
    { key: "faq", title: "Hỏi đáp", version: 1, publishedUtc: PUBLISHED, items: [{ imageUrl: null, title: "Freshbag giao hàng thế nào?", text: "Giao toàn quốc qua SPX.", linkUrl: "", linkLabel: "" }] },
  ],
};

export const SETTINGS: WebSiteSettingsDto = {
  hotline: "0932682008",
  zaloChatUrl: "https://zalo.me/0932682008",
  companyName: "CÔNG TY TNHH SX TM DV FRESHBAG",
  taxCode: "0312345678",
  address: "367 Nguyễn Văn Luông, Phường Phú Lâm, TP. Hồ Chí Minh",
  email: "info@freshbag.com.vn",
  legalRepresentative: "Nguyễn Văn A",
  businessRegistration: "0312345678 do Sở KH&ĐT TP.HCM cấp",
  testBannerEnabled: false,
  testBannerText: "Bản thử nghiệm",
  version: 3,
  publishedUtc: PUBLISHED,
};

export const SITEMAP: WebSitemapDto = {
  products: [IDS.ok, IDS.outOfStock].map((itemId) => ({ itemId, slug: DETAILS[itemId].slug, lastModifiedUtc: PUBLISHED })),
  categories: [{ slug: "balo", lastModifiedUtc: PUBLISHED }, { slug: "tui-deo-cheo", lastModifiedUtc: PUBLISHED }],
};

export function preview(token: string): WebContentPreviewDto | null {
  if (token === PREVIEW_TOKENS.page) return { kind: "Page", key: "gioi-thieu", page: { ...page("gioi-thieu")!, title: "Giới thiệu (bản nháp)" } };
  if (token === PREVIEW_TOKENS.home) return { kind: "HomeSection", key: "hero", homeSection: HOME.sections[0] };
  if (token === PREVIEW_TOKENS.settings) return { kind: "SiteSettings", key: "site", settings: { ...SETTINGS, testBannerEnabled: true } };
  return null;
}

/* ---- Checkout fixtures (quote, place, lookup, admin units) ---- */

/** Quote tokens the mock understands: `ok` places, `expired` → PriceChanged, `outOfStock` → OutOfStock on place. */
export const QUOTE_TOKENS = { ok: "qt-ok", expired: "qt-expired", outOfStock: "qt-oos" };
/** Quote triggers by ward code; `outage` answers HTTP 503. */
export const WARDS = { ok: "26734", unsupported: "99999", shippingDown: "88888", outage: "50300" };
/** Place triggers by phone (any format). */
export const PHONES = { ok: "0901234567", capReached: "0900000003", closed: "0900000004", consentOutdated: "0900000005" };
/** Place trigger: this tax code → ValidationFailed on `Invoice.TaxCode` (edge casing, to exercise case-insensitive mapping). */
export const BAD_TAX_CODE = "0000000000";
export const LOOKUP = { code: "FB-TEST0001", phone: "0901234567", rateLimited: "FB-LIMIT429" };
export const SHIPPING_FEE = 30000;

export const ADMIN_PROVINCES: WebAdminUnitDto[] = [
  { code: "79", name: "Thành phố Hồ Chí Minh" },
  { code: "01", name: "Thành phố Hà Nội" },
];
export const ADMIN_WARDS: Record<string, WebAdminUnitDto[]> = {
  "79": [
    { code: WARDS.ok, name: "Phường Phú Lâm" },
    { code: "26737", name: "Phường Bình Tiên" },
    { code: WARDS.unsupported, name: "Phường Thử SPX không giao" },
    { code: WARDS.shippingDown, name: "Phường Thử SPX gián đoạn" },
    { code: WARDS.outage, name: "Phường Thử hệ thống lỗi" },
  ],
  "01": [
    { code: "00004", name: "Phường Ba Đình" },
    { code: "00070", name: "Phường Hoàn Kiếm" },
  ],
};

export function adminUnits(parent: string | null): WebAdminUnitListDto {
  return { units: parent ? (ADMIN_WARDS[parent] ?? []) : ADMIN_PROVINCES };
}

/** A phone as typed → `0xxxxxxxxx` (separators removed, +84/84 prefix → 0). */
export function phoneDigits(raw: unknown): string {
  const digits = typeof raw === "string" ? raw.replace(/[\s.\-]/g, "").replace(/^\+/, "") : "";
  return digits.startsWith("84") ? `0${digits.slice(2)}` : digits;
}

/** JSON with sorted object keys (the mock's replay fingerprint). */
export function canonicalJson(value: unknown): string {
  return JSON.stringify(value, (_k, v: unknown) =>
    v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) : v,
  );
}

const field = (name: string): ApiErrorDetail => ({ message: "zalo.errors.ValidationFailed", messageParams: { field: name } });

/** The mock edge's quote: OutOfStock/NotSold lines give no token; ward triggers give the shipping refusals. */
export function quoteCart(request: Partial<WebCartQuoteRequestDto> | null, now = Date.now()): ApiEnvelope<WebCartQuoteDto> {
  const lines = Array.isArray(request?.lines) ? request.lines : [];
  const bad: ApiErrorDetail[] = [];
  if (lines.length < 1 || lines.length > 50) bad.push(field("lines"));
  if (!/^\d{2}$/.test(String(request?.provinceCode ?? ""))) bad.push(field("provinceCode"));
  if (!/^\d{5}$/.test(String(request?.wardCode ?? ""))) bad.push(field("wardCode"));
  if (bad.length) return fail("ValidationFailed", "fixture validation", bad);
  if (request!.wardCode === WARDS.unsupported) return fail("ShippingAddressUnsupported");
  if (request!.wardCode === WARDS.shippingDown) return fail("ShippingUnavailable");
  if (!ADMIN_WARDS[request!.provinceCode!]?.some((w) => w.code === request!.wardCode)) return fail("AddressInvalid");

  const quoted: WebCartQuoteLineDto[] = lines.map((line) => {
    const detail = DETAILS[line.itemId];
    const model = detail?.models.find((m) => m.modelId === line.modelId);
    if (!detail || !model) return { itemId: line.itemId, modelId: line.modelId, quantity: line.quantity, name: `Sản phẩm ${line.itemId}`, variantName: null, imageUrl: null, unitPrice: null, originalUnitPrice: null, discountPercent: null, lineTotal: null, state: "NotSold" };
    const state = line.itemId === IDS.outOfStock || !model.inStock ? "OutOfStock" : "Available";
    return {
      itemId: line.itemId,
      modelId: line.modelId,
      quantity: line.quantity,
      name: detail.name,
      variantName: model.name,
      imageUrl: model.imageUrl ?? detail.images[0] ?? null,
      unitPrice: model.price,
      originalUnitPrice: model.originalPrice ?? null,
      discountPercent: model.discountPercent ?? null,
      lineTotal: state === "Available" ? model.price * line.quantity : null,
      state,
    };
  });
  const subtotal = quoted.reduce((sum, l) => sum + (l.lineTotal ?? 0), 0);
  const allAvailable = quoted.every((l) => l.state === "Available");
  return ok({
    lines: quoted,
    subtotal,
    shippingFee: allAvailable ? SHIPPING_FEE : null,
    total: allAvailable ? subtotal + SHIPPING_FEE : null,
    quoteToken: allAvailable ? QUOTE_TOKENS.ok : null,
    expiresUtc: allAvailable ? new Date(now + 15 * 60_000).toISOString() : null,
  });
}

/**
 * The mock edge's placement refusal for a body, or null when it would place. Consent is NOT checked: the fixtures
 * never publish `dieu-khoan-su-dung` (MISSING_PAGE_KEY), so the site sends `accepted: false` and placement must still
 * be exercisable. Use the `consentOutdated` phone for that refusal.
 */
export function placeRefusal(request: Partial<WebPlaceOrderRequestDto> | null): ApiEnvelope<never> | null {
  const bad: ApiErrorDetail[] = [];
  if (!/^[A-Za-z0-9-]{8,64}$/.test(String(request?.clientOrderKey ?? ""))) bad.push(field("clientOrderKey"));
  if (!request?.quoteToken) bad.push(field("quoteToken"));
  if (!/^0[35789]\d{8}$/.test(phoneDigits(request?.phone))) bad.push(field("phone"));
  if (request?.invoice?.taxCode === BAD_TAX_CODE) bad.push(field("Invoice.TaxCode"));
  if (bad.length) return fail("ValidationFailed", "fixture validation", bad);
  const phone = phoneDigits(request!.phone);
  if (phone === PHONES.closed) return fail("OrderingClosed");
  if (request!.quoteToken === QUOTE_TOKENS.outOfStock) return fail("OutOfStock", "fixture", [{ message: "zalo.errors.OutOfStock", messageParams: { index: 0, itemId: IDS.ok, modelId: 1 } }]);
  if (request!.quoteToken !== QUOTE_TOKENS.ok) return fail("PriceChanged");
  if (phone === PHONES.capReached) return fail("OpenOrderCapReached");
  if (phone === PHONES.consentOutdated) return fail("ConsentOutdated");
  return null;
}

export function placedOrder(code: string, now = Date.now()): WebPlacedOrderDto {
  return { code, status: "Placed", statusLabel: "Chờ xác nhận", subtotal: 150000, shippingFee: SHIPPING_FEE, total: 150000 + SHIPPING_FEE, placedUtc: new Date(now).toISOString() };
}

export const LOOKUP_ORDER: WebOrderLookupDto = {
  code: LOOKUP.code,
  status: "InDelivery",
  statusLabel: "Đang giao",
  placedUtc: "2026-11-25T02:00:00Z",
  items: [
    { productName: "Balo X", variantName: "Đen,M", quantity: 1, lineTotal: 150000 },
    { productName: "Balo X", variantName: "Kem,M", quantity: 2, lineTotal: 300000 },
  ],
  subtotal: 450000,
  shippingFee: SHIPPING_FEE,
  total: 450000 + SHIPPING_FEE,
  cancelReason: null,
  cancelReasonLabel: null,
  timeline: [
    { status: "Placed", label: "Đã đặt hàng", atUtc: "2026-11-25T02:00:00Z" },
    { status: "Confirmed", label: "Đã xác nhận", atUtc: "2026-11-25T03:10:00Z" },
    { status: "InDelivery", label: "Đang giao", atUtc: "2026-11-26T01:00:00Z" },
  ],
};

/** A placed mock order as a lookup answer. */
export function lookupOf(order: WebPlacedOrderDto): WebOrderLookupDto {
  return {
    code: order.code,
    status: order.status,
    statusLabel: order.statusLabel,
    placedUtc: order.placedUtc,
    items: [{ productName: "Balo X", variantName: "Đen,M", quantity: 1, lineTotal: order.subtotal }],
    subtotal: order.subtotal,
    shippingFee: order.shippingFee,
    total: order.total,
    cancelReason: null,
    cancelReasonLabel: null,
    timeline: [{ status: order.status, label: order.statusLabel, atUtc: order.placedUtc }],
  };
}
