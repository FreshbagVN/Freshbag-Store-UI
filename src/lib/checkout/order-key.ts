import type { WebPlaceOrderRequestDto } from "../storefront/types";

/** The storage this module needs (`window.sessionStorage` in the browser). Every access is guarded: it may throw. */
export type KeyStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** A place request without its idempotency key. */
export type PlaceOrderBody = Omit<WebPlaceOrderRequestDto, "clientOrderKey">;

export const ORDER_KEY_STORAGE_KEY = "freshbag-order-key";

type Stored = { key: string; fingerprint: string };
/** Fallback when storage is missing or throws, so retries on the same page still reuse the key. */
let memory: Stored | null = null;

/** JSON with object keys sorted at every level; `undefined` members are dropped (as `JSON.stringify` does). */
export function stableStringify(value: unknown): string {
  return JSON.stringify(value, (_key, v: unknown) => {
    if (v && typeof v === "object" && !Array.isArray(v)) {
      const sorted: Record<string, unknown> = {};
      for (const k of Object.keys(v as Record<string, unknown>).sort()) sorted[k] = (v as Record<string, unknown>)[k];
      return sorted;
    }
    return v;
  });
}

/** The fingerprint of the exact place body, minus `clientOrderKey` (also when the caller passes a full request). */
export function orderFingerprint(body: PlaceOrderBody | WebPlaceOrderRequestDto): string {
  const rest: Record<string, unknown> = { ...body };
  delete rest.clientOrderKey;
  return stableStringify(rest);
}

function newKey(): string {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === "function") return c.randomUUID();
  // randomUUID needs a secure context; fall back to 16 random bytes as hex (still matches ^[A-Za-z0-9-]{8,64}$).
  const bytes = new Uint8Array(16);
  if (c && typeof c.getRandomValues === "function") c.getRandomValues(bytes);
  else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function read(storage: KeyStorage | null | undefined): Stored | null {
  try {
    const raw = storage?.getItem(ORDER_KEY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Stored>;
      if (typeof parsed.key === "string" && typeof parsed.fingerprint === "string") return { key: parsed.key, fingerprint: parsed.fingerprint };
    }
  } catch {
    /* fall through to memory */
  }
  return memory;
}

/**
 * The `clientOrderKey` for a place body: the stored key when its fingerprint matches (a retry of the same request),
 * otherwise a fresh UUID stored with the new fingerprint (the body changed, e.g. a new quote token or a new address).
 */
export function getOrderKey(storage: KeyStorage | null | undefined, fingerprint: string): string {
  const stored = read(storage);
  if (stored && stored.fingerprint === fingerprint) return stored.key;
  const next: Stored = { key: newKey(), fingerprint };
  memory = next;
  try {
    storage?.setItem(ORDER_KEY_STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* memory keeps it */
  }
  return next.key;
}

/** Forgets the key (after a placed order, or when the edge says `ClientOrderKeyReused`). */
export function clearOrderKey(storage: KeyStorage | null | undefined): void {
  memory = null;
  try {
    storage?.removeItem(ORDER_KEY_STORAGE_KEY);
  } catch {
    /* nothing stored */
  }
}
