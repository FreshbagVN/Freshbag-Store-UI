"use server";

import { headers } from "next/headers";
import type { PlaceOrderResult, QuoteCartResult, RefreshConsentResult } from "@/lib/checkout/results";
import { placeOrderFor, quoteCartFor, refreshConsentFor } from "@/lib/storefront/checkout";
import { clientIpFrom } from "@/lib/storefront/client-ip";
import type { WebCartQuoteRequestDto, WebPlaceOrderRequestDto } from "@/lib/storefront/types";

/*
 * Checkout server actions. Each validates its (untrusted) input, makes one edge call with the web-caller key (server
 * env only) and the visitor IP from `clientIpFrom(await headers())`, and always resolves to a result union; it never
 * throws to the client. Result types: `@/lib/checkout/results`.
 */

async function visitorIp(): Promise<string | null> {
  try {
    return clientIpFrom(await headers());
  } catch {
    return null;
  }
}

/** Prices the cart for the chosen province/ward: server prices, fee, total and a 15-minute quote token. */
export async function quoteCart(request: WebCartQuoteRequestDto): Promise<QuoteCartResult> {
  return quoteCartFor(request, await visitorIp());
}

/** Places the guest COD order from the quote token. Retries must send the same `clientOrderKey` (see `submitOrder`). */
export async function placeOrder(request: WebPlaceOrderRequestDto): Promise<PlaceOrderResult> {
  return placeOrderFor(request, await visitorIp());
}

/** Re-reads the live privacy and terms pins after `ConsentOutdated` (null pin = page not published). */
export async function refreshConsent(): Promise<RefreshConsentResult> {
  return refreshConsentFor(await visitorIp());
}
