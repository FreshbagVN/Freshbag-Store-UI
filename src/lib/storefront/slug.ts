/** Largest id the site accepts (the edge's item ids are int64; JS numbers are exact up to 2^53 - 1). */
const SEGMENT = /^(?:(.+)-)?([1-9]\d{0,15})$/;

export type ProductSegment = { itemId: number; slug: string | null };

/** Parses `/san-pham/{segment}`: `{slug}-{itemId}` or a bare `{itemId}`. Null for anything else. */
export function parseProductSegment(segment: string): ProductSegment | null {
  const match = SEGMENT.exec(segment);
  if (!match) return null;
  const itemId = Number(match[2]);
  if (!Number.isSafeInteger(itemId) || itemId <= 0) return null;
  return { itemId, slug: match[1] ?? null };
}

/** Canonical product path `/san-pham/{slug}-{itemId}` (bare id when the edge sent no slug). */
export function productPath(slug: string | null | undefined, itemId: number): string {
  const clean = (slug ?? "").trim();
  return clean ? `/san-pham/${encodeURIComponent(clean)}-${itemId}` : `/san-pham/${itemId}`;
}
