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

/** Thrown when the edge cannot answer usefully: transport failure, 401/413/429/503, `InternalError`, bad body or no env. */
export class StorefrontUnavailableError extends Error {
  readonly status?: number;
  readonly code?: string;
  constructor(reason: string, details: { status?: number; code?: string; cause?: unknown } = {}) {
    super(`Storefront unavailable: ${reason}`, details.cause === undefined ? undefined : { cause: details.cause });
    this.name = "StorefrontUnavailableError";
    this.status = details.status;
    this.code = details.code;
  }
}
