/*
 * Pure helpers of the checkout page (client-safe): cart → quote request, which quote belongs to which cart state,
 * which cart lines to flag, and the place body built from the form. Unit-tested without React.
 */
import type { ConsentPin } from "./consent";
import { buildConsent, consentReady } from "./consent";
import { lineStateLabel } from "./errors";
import type { PlaceOrderBody } from "./order-key";
import { isProvinceCode, isWardCode, normalizePhone } from "./validation";
import type { WebCartQuoteDto, WebCartQuoteLineRequestDto, WebCartQuoteRequestDto, WebInvoiceBuyerType, WebOrderInvoiceDto } from "../storefront/types";

/** The part of a cart line the checkout needs (`CartLine` from `lib/cart.tsx`). */
export type CartLineRef = { item_id: number; model_id: number | null; qty: number };

/** Cart key of an item/model pair; the same as `lineKey` in `lib/cart.tsx` (a product without variants is model 0). */
export const pairKey = (itemId: number, modelId: number | null | undefined) => `${itemId}:${modelId ?? 0}`;

/** Quote request lines from the cart: model 0 for a product without variants (platform `ItemModelId`). */
export function quoteLinesOf(lines: readonly CartLineRef[]): WebCartQuoteLineRequestDto[] {
  return lines.map((l) => ({ itemId: l.item_id, modelId: l.model_id ?? 0, quantity: l.qty }));
}

/**
 * Identity of "this cart at this address": a quote answers exactly one signature. Null while the cart is empty or
 * the province/ward is not chosen yet (no quote is asked for then).
 */
export function quoteSignature(lines: readonly CartLineRef[], provinceCode: string, wardCode: string): string | null {
  if (!lines.length || !isProvinceCode(provinceCode) || !isWardCode(wardCode)) return null;
  const request: WebCartQuoteRequestDto = { lines: quoteLinesOf(lines), provinceCode, wardCode };
  return JSON.stringify(request);
}

/** The quote request a signature stands for (the inverse of `quoteSignature`). */
export function quoteRequestOf(signature: string): WebCartQuoteRequestDto {
  return JSON.parse(signature) as WebCartQuoteRequestDto;
}

/**
 * Cart lines that cannot be bought, keyed by `pairKey` → badge ("Hết hàng"/"Ngừng bán"): lines the quote marks
 * unavailable, plus the lines named by a placement `OutOfStock` refusal (by item/model, or by index into the quote).
 */
export function flaggedLines(
  quote: WebCartQuoteDto | null | undefined,
  outOfStock: readonly { itemId: number; modelId: number; index?: number }[] = [],
): Map<string, string> {
  const flags = new Map<string, string>();
  for (const line of quote?.lines ?? []) {
    const label = lineStateLabel(line.state);
    if (label) flags.set(pairKey(line.itemId, line.modelId), label);
  }
  for (const entry of outOfStock) {
    flags.set(pairKey(entry.itemId, entry.modelId), "Hết hàng");
    const byIndex = entry.index != null ? quote?.lines[entry.index] : undefined;
    if (byIndex) flags.set(pairKey(byIndex.itemId, byIndex.modelId), "Hết hàng");
  }
  return flags;
}

/** "HH:mm" (Vietnam time) of a quote expiry, or null when there is none or it is not a date. */
export function expiryLabel(expiresUtc: string | null | undefined): string | null {
  if (!expiresUtc) return null;
  const date = new Date(expiresUtc);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("vi-VN", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Ho_Chi_Minh" }).format(date);
}

/** "dd/MM/yyyy HH:mm" (Vietnam time) for order dates; the raw text when it is not a date. */
export function dateTimeLabel(iso: string | null | undefined): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Ho_Chi_Minh" }).format(date);
}

/** The e-invoice fields as typed (all strings, so the form stays controlled). */
export type InvoiceForm = { buyerType: WebInvoiceBuyerType; taxCode: string; buyerName: string; address: string; email: string };
export const EMPTY_INVOICE: InvoiceForm = { buyerType: "Company", taxCode: "", buyerName: "", address: "", email: "" };

/** The delivery fields as typed. */
export type DeliveryForm = { name: string; phone: string; provinceCode: string; wardCode: string; street: string; note: string };

/** The invoice part of the form for validation/placement: null when the e-invoice toggle is off. */
export function invoiceOf(enabled: boolean, invoice: InvoiceForm): WebOrderInvoiceDto | null {
  if (!enabled) return null;
  return { buyerType: invoice.buyerType, taxCode: invoice.taxCode.trim(), buyerName: invoice.buyerName.trim(), address: invoice.address.trim(), email: invoice.email.trim() };
}

/**
 * The place body (without `clientOrderKey`) from a valid form and the current quote. Normalized (trimmed, phone
 * without separators, empty note → null) so the same form always gives the same body and therefore the same key.
 */
export function buildPlaceBody(input: {
  form: DeliveryForm;
  invoiceEnabled: boolean;
  invoice: InvoiceForm;
  accepted: boolean;
  privacy: ConsentPin | null;
  terms: ConsentPin | null;
  quoteToken: string;
}): PlaceOrderBody {
  const { form } = input;
  const note = form.note.trim();
  return {
    quoteToken: input.quoteToken,
    name: form.name.trim(),
    phone: normalizePhone(form.phone),
    provinceCode: form.provinceCode,
    wardCode: form.wardCode,
    street: form.street.trim(),
    note: note || null,
    consent: buildConsent(input.accepted, input.privacy, input.terms),
    invoice: invoiceOf(input.invoiceEnabled, input.invoice),
  };
}

/** Whether "Đặt hàng" can be pressed: a token for this exact cart/address, both pins, no flagged line, not busy. */
export function canPlace(state: { quoteToken: string | null | undefined; quoteCurrent: boolean; flagged: number; privacy: ConsentPin | null; terms: ConsentPin | null; busy: boolean }): boolean {
  return !!state.quoteToken && state.quoteCurrent && state.flagged === 0 && consentReady(state.privacy, state.terms) && !state.busy;
}
