/*
 * The place-order flow, run in the browser over the server actions. Client-safe and pure apart from the injected
 * storage and actions, so it is unit-tested without Next.
 */
import type { ApiErrorDetail, WebCartQuoteDto, WebCartQuoteLineRequestDto, WebCartQuoteRequestDto, WebPlacedOrderDto, WebPlaceOrderRequestDto } from "../storefront/types";
import { checkoutMessage, fieldErrors, outOfStockLines } from "./errors";
import { clearOrderKey, getOrderKey, orderFingerprint, type KeyStorage, type PlaceOrderBody } from "./order-key";
import type { ActionFailure, PlaceOrderResult, QuoteCartResult } from "./results";

export type SubmitOrderInput = {
  /** The place request without `clientOrderKey`; its quote token and address come from the last quote. */
  body: PlaceOrderBody;
  /** The cart lines that were quoted; used to re-quote with the same lines and address after `PriceChanged`. */
  lines: WebCartQuoteLineRequestDto[];
  place: (request: WebPlaceOrderRequestDto) => Promise<PlaceOrderResult>;
  quote: (request: WebCartQuoteRequestDto) => Promise<QuoteCartResult>;
  /** `window.sessionStorage` (or null when unavailable: an in-memory key is used then). */
  storage: KeyStorage | null;
};

/** Set when the re-quote after `PriceChanged` failed: the failed quote result, so the caller drops the stale quote. */
type RequoteFailure = { requoteFailure?: Extract<QuoteCartResult, { ok: false }> };

export type SubmitOrderOutcome =
  /** Placed: clear the cart and note, `saveLastOrder`, go to `/dat-hang-thanh-cong?code=…`. The key is already cleared. */
  | { kind: "placed"; order: WebPlacedOrderDto }
  /** `PriceChanged`: the cart was re-quoted; show the new prices and ask the visitor to confirm again (never auto-placed). */
  | { kind: "requoted"; quote: WebCartQuoteDto; message: string }
  /**
   * A refusal (placement, or the re-quote after `PriceChanged`). `fields` maps `ValidationFailed` details to form keys;
   * `outOfStock` names the lines of an `OutOfStock` refusal. The cart is kept.
   */
  | ({ kind: "refused"; code: string; message: string; fields: Record<string, string>; outOfStock: { itemId: number; modelId: number; index?: number }[]; details: ApiErrorDetail[] } & RequoteFailure)
  | ({ kind: "rate-limited"; message: string; retryAfterSeconds?: number } & RequoteFailure)
  | ({ kind: "unavailable"; message: string } & RequoteFailure);

type FailureOutcome = Extract<SubmitOrderOutcome, { kind: "refused" | "rate-limited" | "unavailable" }>;

function fromFailure(failure: ActionFailure): FailureOutcome {
  if (failure.kind === "rate-limited") return { kind: "rate-limited", message: checkoutMessage("RateLimited"), retryAfterSeconds: failure.retryAfterSeconds };
  if (failure.kind === "unavailable") return { kind: "unavailable", message: checkoutMessage("unavailable") };
  return { kind: "refused", code: failure.code, message: checkoutMessage(failure.code), fields: fieldErrors(failure.details), outOfStock: failure.code === "OutOfStock" ? outOfStockLines(failure.details) : [], details: failure.details };
}

const unavailable = (): FailureOutcome => ({ kind: "unavailable", message: checkoutMessage("unavailable") });

/**
 * Places the order once per request body: the same body reuses the stored `clientOrderKey` (a retry after a network
 * failure cannot create a duplicate); a changed body (new token, address, form, consent) gets a new key. On
 * `PriceChanged` it re-quotes the same lines and address and returns `requoted`; it never places automatically.
 */
export async function submitOrder({ body, lines, place, quote, storage }: SubmitOrderInput): Promise<SubmitOrderOutcome> {
  const clientOrderKey = getOrderKey(storage, orderFingerprint(body));
  let result: PlaceOrderResult;
  try {
    result = await place({ ...body, clientOrderKey });
  } catch {
    // The action call itself failed (network, deploy skew): keep the key so the retry is idempotent.
    return unavailable();
  }

  if (result.ok) {
    clearOrderKey(storage);
    return { kind: "placed", order: result.order };
  }
  if (result.kind === "refused" && result.code === "ClientOrderKeyReused") clearOrderKey(storage);
  if (result.kind !== "refused" || result.code !== "PriceChanged") return fromFailure(result);

  let requote: QuoteCartResult;
  try {
    requote = await quote({ lines, provinceCode: body.provinceCode, wardCode: body.wardCode });
  } catch {
    return { ...unavailable(), requoteFailure: { ok: false, kind: "unavailable" } };
  }
  if (!requote.ok) return { ...fromFailure(requote), requoteFailure: requote };
  return { kind: "requoted", quote: requote.quote, message: checkoutMessage("PriceChanged") };
}
