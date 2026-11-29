/*
 * Result unions of the checkout and lookup server actions. Client-safe (types only): the UI and `flow.ts` import them
 * from here; the actions return them. A server action never throws to the client: every outcome is one of these.
 */
import type { ApiErrorDetail, WebAdminUnitDto, WebCartQuoteDto, WebOrderLookupDto, WebPlacedOrderDto } from "../storefront/types";
import type { ConsentPin } from "./consent";

/**
 * - `refused`: a business code from the edge (`PriceChanged`, `OutOfStock`, `OrderNotFound`, …) or `ValidationFailed`
 *   from the server-side input check (then no edge call was made). `details` carry `{field}` or `{index,itemId,modelId}`.
 * - `rate-limited`: HTTP 429 / `RateLimited`; `retryAfterSeconds` when the edge sent `Retry-After`.
 * - `unavailable`: outage, 401/413/503, bad body, or missing server env.
 */
export type ActionFailure =
  | { ok: false; kind: "refused"; code: string; details: ApiErrorDetail[] }
  | { ok: false; kind: "rate-limited"; retryAfterSeconds?: number }
  | { ok: false; kind: "unavailable" };

export type QuoteCartResult = { ok: true; quote: WebCartQuoteDto } | ActionFailure;
export type PlaceOrderResult = { ok: true; order: WebPlacedOrderDto } | ActionFailure;
export type LookupOrderResult = { ok: true; order: WebOrderLookupDto } | ActionFailure;
/** A null pin means that page is not published: consent cannot be given ("Chính sách chưa sẵn sàng"). */
export type RefreshConsentResult =
  | { ok: true; privacy: ConsentPin | null; terms: ConsentPin | null }
  | { ok: false; kind: "rate-limited"; retryAfterSeconds?: number }
  | { ok: false; kind: "unavailable" };

/** JSON body of `GET /api/admin-units[?parent=NN]` on success (status 200). Errors: 400/429/503 with `{ error }`. */
export type AdminUnitsResponse = { units: WebAdminUnitDto[] };
export type AdminUnitsErrorResponse = { error: "invalid" | "rate-limited" | "unavailable" };
