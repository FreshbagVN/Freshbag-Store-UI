import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { installFakeEdge } from "@/lib/storefront/__fixtures__/fake-edge";
import { ADMIN_PROVINCES, ADMIN_WARDS } from "@/lib/storefront/__fixtures__/web";

vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-real-ip": "203.0.113.7" }) }));
const { GET } = await import("./route");

const get = (query = "") => GET(new NextRequest(`http://localhost/api/admin-units${query}`, { headers: { "x-real-ip": "203.0.113.7" } }));

let edge: ReturnType<typeof installFakeEdge>;
beforeEach(() => {
  process.env.STOREFRONT_API_BASE_URL = "http://edge.test";
  process.env.STOREFRONT_WEB_CALLER_KEY = "k".repeat(40);
  process.env.STOREFRONT_CLIENT_IP_HEADER = "x-real-ip";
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

describe("GET /api/admin-units", () => {
  it("lists provinces from a cached, IP-free edge read (revalidate 86400, tag admin-units)", async () => {
    const res = await get();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ units: ADMIN_PROVINCES });
    const call = edge.calls[0];
    expect(call.url.pathname).toBe("/api/web/admin-units");
    expect(call.url.search).toBe("");
    expect(call.init.next).toEqual({ revalidate: 86400, tags: ["admin-units"] });
    expect(call.init.cache).toBeUndefined();
    expect(call.headers.has("X-Client-IP")).toBe(false);
    expect(call.headers.get("X-Web-Caller-Key")).toBe("k".repeat(40));
  });

  it("lists the wards of ?parent=79", async () => {
    const res = await get("?parent=79");
    expect(await res.json()).toEqual({ units: ADMIN_WARDS["79"] });
    expect(edge.calls[0].url.searchParams.get("parent")).toBe("79");
  });

  it.each(["?parent=7", "?parent=079", "?parent=ab", "?parent=", "?parent=79&parent=01", "?parent=%2079"])("400 for %s without an edge call", async (query) => {
    const res = await get(query);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "invalid" });
    expect(edge.fn).not.toHaveBeenCalled();
  });

  it("503 JSON on outage or missing env", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 503 })));
    let res = await get();
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: "unavailable" });
    delete process.env.STOREFRONT_API_BASE_URL;
    res = await get();
    expect(res.status).toBe(503);
  });

  it("429 JSON when the edge rate-limits", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 429, headers: { "Retry-After": "5" } })));
    const res = await get();
    expect(res.status).toBe(429);
    expect(res.headers.get("retry-after")).toBe("5");
  });
});
