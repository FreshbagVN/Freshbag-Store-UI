import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { StorefrontUnavailableError } from "@/lib/storefront/errors";
import { proxy } from "./proxy";

const { fetchProductState } = vi.hoisted(() => ({ fetchProductState: vi.fn() }));
vi.mock("@/lib/storefront/api", () => ({ fetchProductState }));

const ok = (slug: string) => ({ ok: true, data: { slug } });
const code = (c: string) => ({ ok: false, code: c });
const req = (path: string, headers: Record<string, string> = {}) => new NextRequest(new URL(path, "http://localhost:3100"), { headers });
const isNext = (res: Response) => res.headers.get("x-middleware-next") === "1";

beforeEach(() => { fetchProductState.mockReset(); });

describe("proxy", () => {
  it("308s a wrong slug to the canonical URL, keeping the query", async () => {
    fetchProductState.mockResolvedValue(ok("balo-x"));
    const res = await proxy(req("/san-pham/wrong-1001?utm=1"));
    expect(res.status).toBe(308);
    expect(res.headers.get("location")).toBe("http://localhost:3100/san-pham/balo-x-1001?utm=1");
  });

  it("308s a bare id", async () => {
    fetchProductState.mockResolvedValue(ok("balo-y"));
    const res = await proxy(req("/san-pham/1002?x=2"));
    expect(res.status).toBe(308);
    expect(res.headers.get("location")).toBe("http://localhost:3100/san-pham/balo-y-1002?x=2");
  });

  it("passes the canonical URL through", async () => {
    fetchProductState.mockResolvedValue(ok("balo-z"));
    expect(isNext(await proxy(req("/san-pham/balo-z-1003")))).toBe(true);
  });

  it("rewrites gone to the 410 status page", async () => {
    fetchProductState.mockResolvedValue(code("WebProductNoLongerAvailable"));
    const res = await proxy(req("/san-pham/x-1004"));
    expect(res.status).toBe(410);
    expect(res.headers.get("x-middleware-rewrite")).toBe("http://localhost:3100/san-pham-ngung-ban");
  });

  it("rewrites unavailable to the 404 status page", async () => {
    fetchProductState.mockResolvedValue(code("WebProductUnavailable"));
    const res = await proxy(req("/san-pham/x-1005"));
    expect(res.status).toBe(404);
    expect(res.headers.get("x-middleware-rewrite")).toBe("http://localhost:3100/san-pham-tam-ngung");
  });

  it("passes not-found through to the page", async () => {
    fetchProductState.mockResolvedValue(code("WebProductNotFound"));
    expect(isNext(await proxy(req("/san-pham/x-1006")))).toBe(true);
  });

  it("passes an upstream failure through to the page", async () => {
    fetchProductState.mockImplementation(async () => { throw new StorefrontUnavailableError("HTTP 503", { status: 503 }); });
    expect(isNext(await proxy(req("/san-pham/x-1007")))).toBe(true);
  });

  it("passes a non-numeric segment through without a call", async () => {
    expect(isNext(await proxy(req("/san-pham/abc")))).toBe(true);
    expect(fetchProductState).not.toHaveBeenCalled();
  });

  it.each<Record<string, string>>([{ "next-router-prefetch": "1" }, { purpose: "prefetch" }, { "sec-purpose": "prefetch;prerender" }])("skips the state check for prefetch %o", async (headers) => {
    expect(isNext(await proxy(req("/san-pham/wrong-1008", headers)))).toBe(true);
    expect(fetchProductState).not.toHaveBeenCalled();
  });

  it("memoizes the state for repeat visits", async () => {
    fetchProductState.mockResolvedValue(ok("balo-m"));
    await proxy(req("/san-pham/balo-m-1009"));
    await proxy(req("/san-pham/balo-m-1009"));
    expect(fetchProductState).toHaveBeenCalledTimes(1);
  });
});
