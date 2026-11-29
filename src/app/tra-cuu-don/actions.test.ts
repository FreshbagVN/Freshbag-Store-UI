import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { installFakeEdge } from "@/lib/storefront/__fixtures__/fake-edge";
import { LOOKUP, LOOKUP_ORDER } from "@/lib/storefront/__fixtures__/web";

const requestHeaders = { current: new Headers() };
vi.mock("next/headers", () => ({ headers: async () => requestHeaders.current }));
vi.mock("next/server", () => ({ connection: async () => undefined }));
vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }));
const { lookupOrder } = await import("./actions");

let edge: ReturnType<typeof installFakeEdge>;
beforeEach(() => {
  process.env.STOREFRONT_API_BASE_URL = "http://edge.test";
  process.env.STOREFRONT_WEB_CALLER_KEY = "k".repeat(40);
  process.env.STOREFRONT_CLIENT_IP_HEADER = "cf-connecting-ip";
  requestHeaders.current = new Headers({ "cf-connecting-ip": "2001:db8::7" });
  edge = installFakeEdge();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  delete process.env.STOREFRONT_API_BASE_URL;
  delete process.env.STOREFRONT_WEB_CALLER_KEY;
  delete process.env.STOREFRONT_CLIENT_IP_HEADER;
});

describe("lookupOrder", () => {
  it.each(["0901234567", "090 123 4567", "+84.901.234.567", "84-901-234-567"])("found with phone %s; code normalized; phone only in the body", async (phone) => {
    const result = await lookupOrder("  fb-test0001 ", phone);
    expect(result).toEqual({ ok: true, order: LOOKUP_ORDER });
    const call = edge.calls[0];
    expect(call.url.pathname).toBe("/api/web/orders/FB-TEST0001/lookup");
    expect(call.url.search).toBe("");
    expect(call.url.href).not.toContain("901");
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Client-IP")).toBe("2001:db8::7");
    expect(call.headers.get("X-Web-Caller-Key")).toBe("k".repeat(40));
  });

  it("wrong phone or unknown code → the same OrderNotFound", async () => {
    await expect(lookupOrder(LOOKUP.code, "0909999999")).resolves.toEqual({ ok: false, kind: "refused", code: "OrderNotFound", details: [] });
    await expect(lookupOrder("FB-ZZZZ9999", LOOKUP.phone)).resolves.toEqual({ ok: false, kind: "refused", code: "OrderNotFound", details: [] });
  });

  it("429 → rate-limited, no crash", async () => {
    await expect(lookupOrder(LOOKUP.rateLimited, LOOKUP.phone)).resolves.toEqual({ ok: false, kind: "rate-limited", retryAfterSeconds: 60 });
  });

  it("malformed input → ValidationFailed without an edge call (no path injection)", async () => {
    const result = await lookupOrder("FB-TEST0001/../../admin", "12");
    expect(result).toMatchObject({ ok: false, kind: "refused", code: "ValidationFailed" });
    expect(edge.fn).not.toHaveBeenCalled();
  });

  it("missing env or outage → unavailable", async () => {
    delete process.env.STOREFRONT_WEB_CALLER_KEY;
    await expect(lookupOrder(LOOKUP.code, LOOKUP.phone)).resolves.toEqual({ ok: false, kind: "unavailable" });
    process.env.STOREFRONT_WEB_CALLER_KEY = "k".repeat(40);
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 503 })));
    await expect(lookupOrder(LOOKUP.code, LOOKUP.phone)).resolves.toEqual({ ok: false, kind: "unavailable" });
  });

  it("headers() failing does not crash the action (no IP sent)", async () => {
    requestHeaders.current = null as never;
    const result = await lookupOrder(LOOKUP.code, LOOKUP.phone);
    expect(result.ok).toBe(true);
    expect(edge.calls[0].headers.has("X-Client-IP")).toBe(false);
  });
});
