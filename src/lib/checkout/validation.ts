/*
 * Checkout and lookup input rules, shared by the browser (inline errors before any call) and the server actions
 * (untrusted input). Mirrors the platform's `WebCheckoutLimits`. Failures are error details in the edge's own shape
 * (`{ messageParams: { field } }`), so `fieldErrors()` maps local and server failures the same way.
 */
import { INVOICE_BUYER_TYPES } from "../storefront/types";
import type {
  ApiErrorDetail,
  WebCartQuoteLineRequestDto,
  WebCartQuoteRequestDto,
  WebInvoiceBuyerType,
  WebOrderConsentDto,
  WebOrderInvoiceDto,
  WebPlaceOrderRequestDto,
} from "../storefront/types";

export const LIMITS = {
  maxLines: 50,
  minQuantity: 1,
  maxQuantity: 999,
  nameMax: 100,
  phoneRawMax: 32,
  streetMax: 200,
  noteMax: 500,
  quoteTokenMax: 4096,
  contentHashMax: 128,
  buyerNameMax: 200,
  invoiceAddressMax: 300,
  emailMax: 254,
} as const;

export const PATTERNS = {
  vnMobile: /^(0|\+?84)[35789]\d{8}$/,
  taxCode: /^\d{10}(\d{3})?$/,
  email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  orderCode: /^FB-[A-Z0-9]{8}$/,
  provinceCode: /^\d{2}$/,
  wardCode: /^\d{5}$/,
  clientOrderKey: /^[A-Za-z0-9-]{8,64}$/,
} as const;

export type Validated<T> = { ok: true; value: T } | { ok: false; details: ApiErrorDetail[] };

/** One `ValidationFailed`-shaped detail naming a field path. */
export function fieldDetail(field: string): ApiErrorDetail {
  return { message: null, messageParams: { field } };
}

const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

/** Strips spaces, dots and dashes from a phone as typed. */
export function normalizePhone(raw: unknown): string {
  return typeof raw === "string" ? raw.replace(/[\s.\-]/g, "") : "";
}

/** A Vietnamese mobile number in any of the common formats (`0901 234 567`, `+84.901.234.567`, `84901234567`). */
export function isVnMobile(raw: unknown): boolean {
  return typeof raw === "string" && raw.length <= LIMITS.phoneRawMax && PATTERNS.vnMobile.test(normalizePhone(raw));
}

export function isTaxCode(raw: unknown): boolean {
  return PATTERNS.taxCode.test(str(raw));
}

export function isEmail(raw: unknown): boolean {
  const v = str(raw);
  return v.length <= LIMITS.emailMax && PATTERNS.email.test(v);
}

export const isProvinceCode = (v: unknown): v is string => typeof v === "string" && PATTERNS.provinceCode.test(v);
export const isWardCode = (v: unknown): v is string => typeof v === "string" && PATTERNS.wardCode.test(v);

/** Lookup code as typed → `FB-XXXXXXXX` (trimmed, uppercased), or null when it is not one. */
export function normalizeOrderCode(raw: unknown): string | null {
  const code = str(raw).toUpperCase();
  return PATTERNS.orderCode.test(code) ? code : null;
}

/** The delivery + invoice fields of the checkout form (as the visitor typed them). */
export type CheckoutForm = {
  name: string;
  phone: string;
  provinceCode: string;
  wardCode: string;
  street: string;
  note?: string | null;
  invoice?: Partial<WebOrderInvoiceDto> | null;
};

/** Inline checks of the checkout form; an empty array means valid. Invoice fields are `invoice.*`. */
export function validateCheckoutForm(form: CheckoutForm): ApiErrorDetail[] {
  const fields: string[] = [];
  const name = str(form.name);
  if (name.length < 1 || name.length > LIMITS.nameMax) fields.push("name");
  if (!isVnMobile(form.phone)) fields.push("phone");
  if (!isProvinceCode(form.provinceCode)) fields.push("provinceCode");
  if (!isWardCode(form.wardCode)) fields.push("wardCode");
  const street = str(form.street);
  if (street.length < 1 || street.length > LIMITS.streetMax) fields.push("street");
  if (str(form.note).length > LIMITS.noteMax) fields.push("note");
  if (form.invoice) fields.push(...invoiceFields(form.invoice));
  return fields.map(fieldDetail);
}

function invoiceFields(invoice: Partial<WebOrderInvoiceDto>): string[] {
  const fields: string[] = [];
  if (!INVOICE_BUYER_TYPES.includes(str(invoice.buyerType) as WebInvoiceBuyerType)) fields.push("invoice.buyerType");
  if (!isTaxCode(invoice.taxCode)) fields.push("invoice.taxCode");
  const buyerName = str(invoice.buyerName);
  if (buyerName.length < 1 || buyerName.length > LIMITS.buyerNameMax) fields.push("invoice.buyerName");
  const address = str(invoice.address);
  if (address.length < 1 || address.length > LIMITS.invoiceAddressMax) fields.push("invoice.address");
  if (!isEmail(invoice.email)) fields.push("invoice.email");
  return fields;
}

const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const isId = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= 0;

/** Server-side check of an untrusted quote request: 1–50 unique lines, quantity 1–999, province/ward codes. */
export function parseQuoteRequest(input: unknown): Validated<WebCartQuoteRequestDto> {
  if (!isRecord(input)) return { ok: false, details: [fieldDetail("lines")] };
  const fields: string[] = [];
  const lines: WebCartQuoteLineRequestDto[] = [];
  if (!Array.isArray(input.lines) || input.lines.length < 1 || input.lines.length > LIMITS.maxLines) {
    fields.push("lines");
  } else {
    const seen = new Set<string>();
    input.lines.forEach((line: unknown, i: number) => {
      if (!isRecord(line) || !isId(line.itemId) || !isId(line.modelId)) return void fields.push(`lines[${i}]`);
      const q = line.quantity;
      if (typeof q !== "number" || !Number.isInteger(q) || q < LIMITS.minQuantity || q > LIMITS.maxQuantity) return void fields.push(`lines[${i}].quantity`);
      const pair = `${line.itemId}:${line.modelId}`;
      if (seen.has(pair)) return void fields.push(`lines[${i}]`);
      seen.add(pair);
      lines.push({ itemId: line.itemId, modelId: line.modelId, quantity: q });
    });
  }
  if (!isProvinceCode(input.provinceCode)) fields.push("provinceCode");
  if (!isWardCode(input.wardCode)) fields.push("wardCode");
  if (fields.length) return { ok: false, details: fields.map(fieldDetail) };
  return { ok: true, value: { lines, provinceCode: input.provinceCode as string, wardCode: input.wardCode as string } };
}

function parseConsent(input: unknown): WebOrderConsentDto | null {
  if (!isRecord(input) || typeof input.accepted !== "boolean") return null;
  const version = (v: unknown) => (v == null ? null : typeof v === "number" && Number.isInteger(v) && v >= 1 ? v : undefined);
  const hash = (v: unknown) => (v == null ? null : typeof v === "string" && v.length <= LIMITS.contentHashMax ? v : undefined);
  const consent = {
    accepted: input.accepted,
    privacyVersion: version(input.privacyVersion),
    privacyContentHash: hash(input.privacyContentHash),
    termsVersion: version(input.termsVersion),
    termsContentHash: hash(input.termsContentHash),
  };
  return Object.values(consent).some((v) => v === undefined) ? null : (consent as WebOrderConsentDto);
}

/** Server-side check + normalization of an untrusted place request (trimmed strings, phone without separators). */
export function parsePlaceRequest(input: unknown): Validated<WebPlaceOrderRequestDto> {
  if (!isRecord(input)) return { ok: false, details: [fieldDetail("clientOrderKey")] };
  const fields: string[] = [];
  const key = input.clientOrderKey;
  if (typeof key !== "string" || !PATTERNS.clientOrderKey.test(key)) fields.push("clientOrderKey");
  const token = input.quoteToken;
  if (typeof token !== "string" || !token.trim() || token.length > LIMITS.quoteTokenMax) fields.push("quoteToken");
  const invoiceInput = input.invoice == null ? null : isRecord(input.invoice) ? (input.invoice as Partial<WebOrderInvoiceDto>) : undefined;
  if (invoiceInput === undefined) fields.push("invoice");
  if (input.note != null && typeof input.note !== "string") fields.push("note");
  const form: CheckoutForm = {
    name: str(input.name),
    phone: typeof input.phone === "string" ? input.phone : "",
    provinceCode: typeof input.provinceCode === "string" ? input.provinceCode : "",
    wardCode: typeof input.wardCode === "string" ? input.wardCode : "",
    street: str(input.street),
    note: typeof input.note === "string" ? input.note : null,
    invoice: invoiceInput ?? null,
  };
  for (const d of validateCheckoutForm(form)) fields.push(d.messageParams!.field!);
  const consent = parseConsent(input.consent);
  if (!consent) fields.push("consent");
  if (fields.length) return { ok: false, details: fields.map(fieldDetail) };

  const note = str(form.note);
  const value: WebPlaceOrderRequestDto = {
    clientOrderKey: key as string,
    quoteToken: (token as string).trim(),
    name: form.name,
    phone: normalizePhone(form.phone),
    provinceCode: form.provinceCode,
    wardCode: form.wardCode,
    street: form.street,
    note: note || null,
    consent: consent!,
    invoice: invoiceInput
      ? { buyerType: str(invoiceInput.buyerType) as WebInvoiceBuyerType, taxCode: str(invoiceInput.taxCode), buyerName: str(invoiceInput.buyerName), address: str(invoiceInput.address), email: str(invoiceInput.email) }
      : null,
  };
  return { ok: true, value };
}

/** Lookup inputs: the normalized code (`code` field) and a VN mobile (`phone` field, sent without separators). */
export function parseLookupRequest(code: unknown, phone: unknown): Validated<{ code: string; phone: string }> {
  const fields: string[] = [];
  const normalized = normalizeOrderCode(code);
  if (!normalized) fields.push("code");
  if (!isVnMobile(phone)) fields.push("phone");
  if (fields.length) return { ok: false, details: fields.map(fieldDetail) };
  return { ok: true, value: { code: normalized!, phone: normalizePhone(phone) } };
}
