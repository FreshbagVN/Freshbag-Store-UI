/*
 * Test-only fake of the Storefront edge for the action and route-handler specs: a `fetch` stub that answers the
 * checkout routes from the shared fixtures (same triggers as `scripts/mock-storefront.mjs`) and records every call.
 */
import { vi } from "vitest";
import { LOOKUP, LOOKUP_ORDER, WARDS, adminUnits, fail, ok, page, phoneDigits, placeRefusal, placedOrder, quoteCart } from "./web";

export type FakeCall = { url: URL; method: string; headers: Headers; body: unknown; init: RequestInit & { next?: { revalidate?: number; tags?: string[] } } };

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...headers } });

export function installFakeEdge(overrides: { pages?: Record<string, { version: number; contentHash: string } | null> } = {}) {
  const calls: FakeCall[] = [];
  const fn = vi.fn(async (input: RequestInfo | URL, init: FakeCall["init"] = {}) => {
    const url = new URL(String(input));
    const body = typeof init.body === "string" ? JSON.parse(init.body) : undefined;
    calls.push({ url, method: init.method ?? "GET", headers: new Headers(init.headers), body, init });
    const path = url.pathname;
    if (path === "/api/web/checkout/quote") {
      if (body?.wardCode === WARDS.outage) return json(fail("UpstreamUnavailable"), 503);
      return json(quoteCart(body));
    }
    if (path === "/api/web/orders") return json(placeRefusal(body) ?? ok(placedOrder("FB-WEB00001", 0)));
    const lookup = /^\/api\/web\/orders\/([^/]+)\/lookup$/.exec(path);
    if (lookup) {
      const code = decodeURIComponent(lookup[1]);
      if (code === LOOKUP.rateLimited) return json(fail("RateLimited"), 429, { "Retry-After": "60" });
      return json(code === LOOKUP.code && phoneDigits(body?.phone) === LOOKUP.phone ? ok(LOOKUP_ORDER) : fail("OrderNotFound"));
    }
    if (path === "/api/web/admin-units") return json(ok(adminUnits(url.searchParams.get("parent"))));
    const content = /^\/api\/web\/content\/pages\/([^/]+)$/.exec(path);
    if (content) {
      const key = decodeURIComponent(content[1]);
      if (overrides.pages && key in overrides.pages) {
        const pin = overrides.pages[key];
        return json(pin ? ok({ ...page("gioi-thieu")!, key, ...pin }) : fail("WebContentNotFound"));
      }
      const doc = page(key);
      return json(doc ? ok(doc) : fail("WebContentNotFound"));
    }
    return json(fail("NotFound"), 404);
  });
  vi.stubGlobal("fetch", fn);
  return { fn, calls };
}
