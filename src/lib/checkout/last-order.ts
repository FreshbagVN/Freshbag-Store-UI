import type { WebPlacedOrderDto } from "../storefront/types";
import type { KeyStorage } from "./order-key";

/** sessionStorage key of the placed-order summary the success page shows (no phone or other PII). */
export const LAST_ORDER_STORAGE_KEY = "freshbag-last-order";

export type LastOrderSummary = Pick<WebPlacedOrderDto, "code" | "status" | "statusLabel" | "subtotal" | "shippingFee" | "total" | "placedUtc">;

export function saveLastOrder(storage: KeyStorage | null | undefined, order: WebPlacedOrderDto): void {
  const summary: LastOrderSummary = { code: order.code, status: order.status, statusLabel: order.statusLabel, subtotal: order.subtotal, shippingFee: order.shippingFee, total: order.total, placedUtc: order.placedUtc };
  try {
    storage?.setItem(LAST_ORDER_STORAGE_KEY, JSON.stringify(summary));
  } catch {
    /* the success page falls back to the code alone */
  }
}

/** The stored summary when its code matches `code` (the `?code=` of the success page), else null. */
export function readLastOrder(storage: Pick<Storage, "getItem"> | null | undefined, code: string | null | undefined): LastOrderSummary | null {
  if (!code) return null;
  try {
    const raw = storage?.getItem(LAST_ORDER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LastOrderSummary>;
    if (parsed?.code !== code || typeof parsed.total !== "number") return null;
    return parsed as LastOrderSummary;
  } catch {
    return null;
  }
}
