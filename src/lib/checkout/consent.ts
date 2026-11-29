import type { WebOrderConsentDto } from "../storefront/types";

/** The live version + content hash of a consent page (privacy `chinh-sach-bao-mat`, terms `dieu-khoan-su-dung`). */
export type ConsentPin = { version: number; contentHash: string };

export const CONSENT_PAGE_KEYS = { privacy: "chinh-sach-bao-mat", terms: "dieu-khoan-su-dung" } as const;

/** Picks the pin out of a page DTO; null when the page is missing or its pin is unusable. */
export function consentPin(page: { version?: number | null; contentHash?: string | null } | null | undefined): ConsentPin | null {
  if (!page) return null;
  const { version, contentHash } = page;
  if (typeof version !== "number" || !Number.isInteger(version) || version < 1) return null;
  if (typeof contentHash !== "string" || !contentHash.trim()) return null;
  return { version, contentHash };
}

/** True when both pages are published, so the consent box can be offered and placement enabled. */
export function consentReady(privacy: ConsentPin | null | undefined, terms: ConsentPin | null | undefined): boolean {
  return !!privacy && !!terms;
}

/**
 * The `consent` of a place request. A missing page gives `accepted: false` (the edge then answers `ConsentRequired`);
 * the checkout shows "Chính sách chưa sẵn sàng" and keeps placement disabled in that case.
 */
export function buildConsent(accepted: boolean, privacy: ConsentPin | null | undefined, terms: ConsentPin | null | undefined): WebOrderConsentDto {
  if (!privacy || !terms) {
    return { accepted: false, privacyVersion: privacy?.version ?? null, privacyContentHash: privacy?.contentHash ?? null, termsVersion: terms?.version ?? null, termsContentHash: terms?.contentHash ?? null };
  }
  return { accepted: accepted === true, privacyVersion: privacy.version, privacyContentHash: privacy.contentHash, termsVersion: terms.version, termsContentHash: terms.contentHash };
}
