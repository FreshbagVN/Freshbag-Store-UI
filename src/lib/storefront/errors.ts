/** What a Storefront business error code means for the site. */
export type StorefrontErrorKind = "not-found" | "gone" | "unavailable" | "invalid";

const KINDS: Record<string, StorefrontErrorKind> = {
  WebProductNotFound: "not-found",
  WebCategoryNotFound: "not-found",
  WebContentNotFound: "not-found",
  WebContentPreviewInvalid: "not-found",
  WebProductNoLongerAvailable: "gone",
  WebProductUnavailable: "unavailable",
  ValidationFailed: "invalid",
};

/** Maps an `error.code` (the string enum name, never the message) to its kind; null for a code the site does not know. */
export function classifyErrorCode(code: string): { kind: StorefrontErrorKind } | null {
  const kind = Object.prototype.hasOwnProperty.call(KINDS, code) ? KINDS[code] : undefined;
  return kind ? { kind } : null;
}

/**
 * Thrown when the edge cannot answer usefully: transport failure, 401/413/429/503, `InternalError`, bad body or no env.
 * A rate limit (HTTP 429, or `RateLimited` at any status) is thrown too, but carries `code: "RateLimited"` and, when the
 * edge sent `Retry-After` in seconds, `retryAfterSeconds`; use {@link isRateLimited} to tell it apart from an outage.
 */
export class StorefrontUnavailableError extends Error {
  readonly status?: number;
  readonly code?: string;
  readonly retryAfterSeconds?: number;
  constructor(reason: string, details: { status?: number; code?: string; retryAfterSeconds?: number; cause?: unknown } = {}) {
    super(`Storefront unavailable: ${reason}`, details.cause === undefined ? undefined : { cause: details.cause });
    this.name = "StorefrontUnavailableError";
    this.status = details.status;
    this.code = details.code;
    this.retryAfterSeconds = details.retryAfterSeconds;
  }
}

export const RATE_LIMITED_CODE = "RateLimited";

/** True for a {@link StorefrontUnavailableError} raised by the edge's rate limiter (HTTP 429 or code `RateLimited`). */
export function isRateLimited(error: unknown): error is StorefrontUnavailableError & { code: typeof RATE_LIMITED_CODE } {
  return error instanceof StorefrontUnavailableError && error.code === RATE_LIMITED_CODE;
}
