import "server-only";
import { CONTENT_TTL_SECONDS, readStorefrontConfig } from "./config";
import { RATE_LIMITED_CODE, StorefrontUnavailableError } from "./errors";
import type { ApiEnvelope, ApiErrorDetail } from "./types";

export { isRateLimited, StorefrontUnavailableError } from "./errors";

export type QueryValue = string | number | readonly string[] | null | undefined;
export type StorefrontQuery = Record<string, QueryValue>;

/**
 * A shared read: cached for `revalidate` seconds (default {@link CONTENT_TTL_SECONDS}) and tagged. It never carries the
 * visitor IP, so the cache entry is not split per visitor and the edge counts it in the `web:server` bucket.
 */
export type CachedRequest = { cache: "cached"; tags: readonly string[]; query?: StorefrontQuery; revalidate?: number };
/** A per-visitor read: never cached, forwards the visitor IP (`X-Client-IP`) when known. */
export type NoStoreRequest = { cache: "no-store"; clientIp?: string | null; query?: StorefrontQuery };
export type StorefrontRequest = CachedRequest | NoStoreRequest;

/**
 * A usable edge answer. A business refusal (HTTP 200 with `error.code`) is `{ ok: false, code }`, with the edge's
 * `details` (field / line params) when it sent any. Rate limits and outages are never a result: they throw
 * {@link StorefrontUnavailableError} (`isRateLimited` tells a rate limit apart).
 */
export type StorefrontResult<T> = { ok: true; data: T } | { ok: false; code: string; details?: ApiErrorDetail[] };

/** Codes that arrive at HTTP 200 but mean the edge or core failed. */
const UNAVAILABLE_CODES = new Set(["InternalError", "UpstreamUnavailable", "RateLimited", "WebCallerUnauthorized", "PayloadTooLarge"]);

/** Builds `?a=1&cat=x&cat=y`: arrays repeat the key, empty values are dropped. */
export function buildQueryString(query: StorefrontQuery | undefined): string {
  if (!query) return "";
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value == null) continue;
    if (Array.isArray(value)) {
      for (const item of value as readonly string[]) if (item !== "") params.append(key, item);
    } else if (value !== "") {
      params.append(key, String(value));
    }
  }
  const text = params.toString();
  return text ? `?${text}` : "";
}

/** Headers of every web call; the visitor IP is added only for per-visitor (no-store) calls. */
export function storefrontHeaders(callerKey: string, clientIp?: string | null, accept = "application/json", contentType?: string): Headers {
  const headers = new Headers({ Accept: accept, "X-Web-Caller-Key": callerKey });
  if (contentType) headers.set("Content-Type", contentType);
  if (clientIp) headers.set("X-Client-IP", clientIp);
  return headers;
}

/**
 * Low-level request to `/api/web/*` for non-JSON bodies (images). Always `no-store`; throws
 * {@link StorefrontUnavailableError} on missing env or a transport failure, otherwise returns the raw response.
 */
export async function storefrontFetchRaw(path: string, options: { clientIp?: string | null; accept?: string } = {}): Promise<Response> {
  const config = readStorefrontConfig();
  if (!config) throw new StorefrontUnavailableError("STOREFRONT_API_BASE_URL or STOREFRONT_WEB_CALLER_KEY is not set");
  try {
    return await fetch(config.baseUrl + path, {
      headers: storefrontHeaders(config.callerKey, options.clientIp, options.accept ?? "*/*"),
      cache: "no-store",
    });
  } catch (cause) {
    throw new StorefrontUnavailableError("network error", { cause });
  }
}

function requireConfig() {
  const config = readStorefrontConfig();
  if (!config) throw new StorefrontUnavailableError("STOREFRONT_API_BASE_URL or STOREFRONT_WEB_CALLER_KEY is not set");
  return config;
}

/** `Retry-After` as whole seconds (the HTTP-date form is ignored). */
function retryAfterSeconds(response: Response): number | undefined {
  const value = response.headers.get("retry-after")?.trim();
  return value && /^\d{1,6}$/.test(value) ? Number(value) : undefined;
}

async function send<T>(url: string, init: RequestInit): Promise<StorefrontResult<T>> {
  let response: Response;
  try {
    response = await fetch(url, init);
  } catch (cause) {
    throw new StorefrontUnavailableError("network error", { cause });
  }
  return readEnvelope<T>(response);
}

/**
 * Unwraps an edge answer. Business errors arrive at 200; 401/413/429/503 (and any other status) mean the edge refused
 * or failed and throw. A 429, or `RateLimited` at any status, throws with `code: "RateLimited"`.
 */
async function readEnvelope<T>(response: Response): Promise<StorefrontResult<T>> {
  const retryAfter = retryAfterSeconds(response);
  if (response.status !== 200) {
    void response.body?.cancel().catch(() => undefined);
    const code = response.status === 429 ? RATE_LIMITED_CODE : undefined;
    throw new StorefrontUnavailableError(`HTTP ${response.status}`, { status: response.status, code, retryAfterSeconds: retryAfter });
  }

  let envelope: ApiEnvelope<T>;
  try {
    envelope = (await response.json()) as ApiEnvelope<T>;
  } catch (cause) {
    throw new StorefrontUnavailableError("response is not JSON", { status: response.status, cause });
  }
  if (!envelope || typeof envelope !== "object") throw new StorefrontUnavailableError("response is not an envelope", { status: response.status });

  const code = envelope.error?.code;
  if (envelope.error) {
    if (!code || UNAVAILABLE_CODES.has(code)) {
      throw new StorefrontUnavailableError(`error code ${code ?? "(none)"}`, { status: response.status, code: code ?? undefined, retryAfterSeconds: retryAfter });
    }
    const details = Array.isArray(envelope.error.details) ? envelope.error.details.filter((d) => d && typeof d === "object") : [];
    return details.length ? { ok: false, code, details } : { ok: false, code };
  }
  if (envelope.data === undefined || envelope.data === null) throw new StorefrontUnavailableError("envelope has no data", { status: response.status });
  return { ok: true, data: envelope.data };
}

/**
 * GET a Storefront web route and unwrap its envelope. Business errors (HTTP 200 with `error.code`) come back as
 * `{ ok: false, code, details? }`; anything that is not a usable answer throws {@link StorefrontUnavailableError}
 * (a rate limit with `code: "RateLimited"`).
 */
export async function storefrontGet<T>(path: string, request: StorefrontRequest): Promise<StorefrontResult<T>> {
  const config = requireConfig();
  const url = config.baseUrl + path + buildQueryString(request.query);
  const init: RequestInit & { next?: { revalidate: number; tags: string[] } } =
    request.cache === "cached"
      ? { headers: storefrontHeaders(config.callerKey), next: { revalidate: request.revalidate ?? CONTENT_TTL_SECONDS, tags: [...request.tags] } }
      : { headers: storefrontHeaders(config.callerKey, request.clientIp), cache: "no-store" };
  return send<T>(url, init);
}

/**
 * POST a JSON body to a Storefront web route (checkout quote, placement, lookup). Always `no-store`, forwards the
 * visitor IP when known. Same contract as {@link storefrontGet}: data, a business refusal with its `details`, or a
 * thrown {@link StorefrontUnavailableError} for outages and rate limits (`isRateLimited(error)` is true for a 429 or
 * `RateLimited`, with `retryAfterSeconds` when the edge sent one).
 */
export async function storefrontPost<T>(path: string, body: unknown, options: { clientIp?: string | null } = {}): Promise<StorefrontResult<T>> {
  const config = requireConfig();
  return send<T>(config.baseUrl + path, {
    method: "POST",
    headers: storefrontHeaders(config.callerKey, options.clientIp, "application/json", "application/json"),
    body: JSON.stringify(body),
    cache: "no-store",
  });
}
