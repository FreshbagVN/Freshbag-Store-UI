import { NextResponse, type NextRequest } from "next/server";
import { fetchProductState } from "@/lib/storefront/api";
import { clientIpFrom } from "@/lib/storefront/client-ip";
import { classifyErrorCode } from "@/lib/storefront/errors";
import { parseProductSegment, productPath } from "@/lib/storefront/slug";

/**
 * Product URL state, before the page renders (a page cannot set 410, and a 308 must be a real redirect):
 * - wrong slug or bare id → 308 to `/san-pham/{slug}-{itemId}` (query kept);
 * - no longer available → 410 on the internal `/san-pham-ngung-ban` page;
 * - unavailable → 404 on the internal `/san-pham-tam-ngung` page;
 * - not found, a non-numeric segment or an edge failure → passed through; the page answers (404 / error boundary).
 */
export const config = { matcher: "/san-pham/:segment" };

type ProductState = { kind: "ok"; slug: string } | { kind: "gone" } | { kind: "unavailable" } | { kind: "not-found" };

const MEMO_TTL_MS = 60_000;
const MEMO_MAX_ENTRIES = 1000;
const memo = new Map<number, { expires: number; state: ProductState }>();

function remember(itemId: number, state: ProductState) {
  memo.delete(itemId);
  memo.set(itemId, { expires: Date.now() + MEMO_TTL_MS, state });
  while (memo.size > MEMO_MAX_ENTRIES) {
    const oldest = memo.keys().next().value;
    if (oldest === undefined) break;
    memo.delete(oldest);
  }
}

async function productState(itemId: number, clientIp: string | null): Promise<ProductState | null> {
  const cached = memo.get(itemId);
  if (cached && cached.expires > Date.now()) return cached.state;
  if (cached) memo.delete(itemId);
  try {
    const result = await fetchProductState(itemId, clientIp);
    let state: ProductState | null;
    if (result.ok) state = { kind: "ok", slug: result.data.slug };
    else {
      const kind = classifyErrorCode(result.code)?.kind;
      state = kind === "gone" ? { kind: "gone" } : kind === "unavailable" ? { kind: "unavailable" } : kind === "not-found" || kind === "invalid" ? { kind: "not-found" } : null;
    }
    if (state) remember(itemId, state);
    return state;
  } catch {
    return null;
  }
}

/** Link/RSC prefetches skip the state check so a product grid does not spend the visitor's rate-limit budget. */
function isPrefetch(request: NextRequest): boolean {
  const h = request.headers;
  return h.has("next-router-prefetch") || /prefetch/i.test(h.get("purpose") ?? "") || /prefetch/i.test(h.get("sec-purpose") ?? "");
}

export async function proxy(request: NextRequest) {
  if (isPrefetch(request)) return NextResponse.next();
  const segment = request.nextUrl.pathname.slice("/san-pham/".length);
  const parsed = parseProductSegment(segment);
  if (!parsed) return NextResponse.next();

  const state = await productState(parsed.itemId, clientIpFrom(request.headers));
  if (!state || state.kind === "not-found") return NextResponse.next();

  if (state.kind === "ok") {
    const canonical = productPath(state.slug, parsed.itemId);
    if (canonical === request.nextUrl.pathname) return NextResponse.next();
    const target = request.nextUrl.clone();
    target.pathname = canonical;
    return NextResponse.redirect(target, 308);
  }

  const statusPage = new URL(state.kind === "gone" ? "/san-pham-ngung-ban" : "/san-pham-tam-ngung", request.url);
  return NextResponse.rewrite(statusPage, { status: state.kind === "gone" ? 410 : 404 });
}
