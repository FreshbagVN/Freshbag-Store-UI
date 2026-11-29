import "server-only";
import { revalidateTag } from "next/cache";
import { CONSENT_PAGE_KEYS, consentPin, type ConsentPin } from "@/lib/checkout/consent";
import type { ActionFailure, LookupOrderResult, PlaceOrderResult, QuoteCartResult, RefreshConsentResult } from "@/lib/checkout/results";
import { parseLookupRequest, parsePlaceRequest, parseQuoteRequest } from "@/lib/checkout/validation";
import { fetchPage } from "./api";
import { storefrontGet, storefrontPost, type StorefrontResult } from "./client";
import { STOREFRONT_TAGS } from "./config";
import { isRateLimited } from "./errors";
import type { ApiErrorDetail, WebAdminUnitListDto, WebCartQuoteDto, WebOrderLookupDto, WebPageDto, WebPlacedOrderDto } from "./types";

/*
 * Server side of the checkout and lookup: input checks, one edge call, and a result union. Nothing here throws to the
 * caller; the server actions in `app/thanh-toan/actions.ts` and `app/tra-cuu-don/actions.ts` are thin wrappers that
 * add the visitor IP.
 */

/** Admin units change rarely: cached for a day under their own tag, never split per visitor (no IP). */
export const ADMIN_UNITS_TTL_SECONDS = 86_400;
export const ADMIN_UNITS_TAG = "admin-units";

/** A thrown edge failure as a result: rate limit or outage (missing env, transport, 401/413/503, bad body, bug). */
export function failureFrom(error: unknown): Extract<ActionFailure, { kind: "rate-limited" | "unavailable" }> {
  if (isRateLimited(error)) return error.retryAfterSeconds === undefined ? { ok: false, kind: "rate-limited" } : { ok: false, kind: "rate-limited", retryAfterSeconds: error.retryAfterSeconds };
  // Log the reason only (never the body, which may carry a phone or address).
  console.error("[checkout] storefront unavailable:", error instanceof Error ? error.message : String(error));
  return { ok: false, kind: "unavailable" };
}

function refused(result: { code: string; details?: ApiErrorDetail[] }): ActionFailure {
  return { ok: false, kind: "refused", code: result.code, details: result.details ?? [] };
}

/** Prices the cart for the address (`POST /api/web/checkout/quote`). */
export async function quoteCartFor(input: unknown, clientIp: string | null): Promise<QuoteCartResult> {
  const parsed = parseQuoteRequest(input);
  if (!parsed.ok) return { ok: false, kind: "refused", code: "ValidationFailed", details: parsed.details };
  try {
    const result = await storefrontPost<WebCartQuoteDto>("/api/web/checkout/quote", parsed.value, { clientIp });
    return result.ok ? { ok: true, quote: result.data } : refused(result);
  } catch (error) {
    return failureFrom(error);
  }
}

/** Places the guest COD order (`POST /api/web/orders`), exactly once per `clientOrderKey` on the edge. */
export async function placeOrderFor(input: unknown, clientIp: string | null): Promise<PlaceOrderResult> {
  const parsed = parsePlaceRequest(input);
  if (!parsed.ok) return { ok: false, kind: "refused", code: "ValidationFailed", details: parsed.details };
  try {
    const result = await storefrontPost<WebPlacedOrderDto>("/api/web/orders", parsed.value, { clientIp });
    return result.ok ? { ok: true, order: result.data } : refused(result);
  } catch (error) {
    return failureFrom(error);
  }
}

/** Looks an order up by code + phone (`POST /api/web/orders/{code}/lookup`); the phone stays in the body, never the URL. */
export async function lookupOrderFor(code: unknown, phone: unknown, clientIp: string | null): Promise<LookupOrderResult> {
  const parsed = parseLookupRequest(code, phone);
  if (!parsed.ok) return { ok: false, kind: "refused", code: "ValidationFailed", details: parsed.details };
  try {
    const result = await storefrontPost<WebOrderLookupDto>(`/api/web/orders/${encodeURIComponent(parsed.value.code)}/lookup`, { phone: parsed.value.phone }, { clientIp });
    return result.ok ? { ok: true, order: result.data } : refused(result);
  } catch (error) {
    return failureFrom(error);
  }
}

function pinOf(result: StorefrontResult<WebPageDto>): ConsentPin | null {
  return result.ok ? consentPin(result.data) : null;
}

/**
 * The consent pins as cached for pages (`fetchPage`, `content` tag, 5 min). For the `thanh-toan` server page. A page
 * that is not published (or any refusal) gives null; an outage throws like `fetchPage`.
 */
export async function fetchConsentPins(): Promise<{ privacy: ConsentPin | null; terms: ConsentPin | null }> {
  const [privacy, terms] = await Promise.all([fetchPage(CONSENT_PAGE_KEYS.privacy), fetchPage(CONSENT_PAGE_KEYS.terms)]);
  return { privacy: pinOf(privacy), terms: pinOf(terms) };
}

const samePin = (a: ConsentPin | null, b: ConsentPin | null) => a?.version === b?.version && a?.contentHash === b?.contentHash;

/**
 * Live consent pins after `ConsentOutdated`: read uncached (per visitor, with the IP) so a just-republished page is
 * seen at once. When they differ from the cached copies, the `content` tag is marked stale (stale-while-revalidate,
 * profile `max`) so later page renders catch up; an unchanged answer invalidates nothing, so a visitor cannot use this
 * to churn the shared cache.
 */
export async function refreshConsentFor(clientIp: string | null): Promise<RefreshConsentResult> {
  let privacy: ConsentPin | null;
  let terms: ConsentPin | null;
  try {
    const read = (key: string) => storefrontGet<WebPageDto>(`/api/web/content/pages/${encodeURIComponent(key)}`, { cache: "no-store", clientIp });
    const [p, t] = await Promise.all([read(CONSENT_PAGE_KEYS.privacy), read(CONSENT_PAGE_KEYS.terms)]);
    privacy = pinOf(p);
    terms = pinOf(t);
  } catch (error) {
    return failureFrom(error);
  }
  try {
    const cached = await fetchConsentPins();
    if (!samePin(cached.privacy, privacy) || !samePin(cached.terms, terms)) revalidateTag(STOREFRONT_TAGS.content, "max");
  } catch {
    /* the live pins are still right; the cache catches up on its own TTL */
  }
  return { ok: true, privacy, terms };
}

/** Provinces (no parent) or the wards of a province: shared, cached for a day, no visitor IP. Throws on outage. */
export async function fetchAdminUnits(parent: string | null): Promise<StorefrontResult<WebAdminUnitListDto>> {
  return storefrontGet<WebAdminUnitListDto>("/api/web/admin-units", { cache: "cached", tags: [ADMIN_UNITS_TAG], revalidate: ADMIN_UNITS_TTL_SECONDS, query: { parent } });
}
