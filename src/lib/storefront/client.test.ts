import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildQueryString, storefrontFetchRaw, storefrontGet, storefrontPost } from "./client";
import { isRateLimited, StorefrontUnavailableError } from "./errors";
import { CATEGORIES, fail, ok } from "./__fixtures__/web";

const KEY = "k".repeat(40);
type Init = RequestInit & { next?: { revalidate?: number; tags?: string[] } };

function mockFetch(response: Response | (() => Promise<Response>)) {
  const fn = vi.fn(async (input: RequestInfo | URL, init?: Init) => {
    void input; void init;
    return typeof response === "function" ? response() : response.clone();
  });
  vi.stubGlobal("fetch", fn);
  return fn;
}
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const call = (fn: ReturnType<typeof mockFetch>) => ({ url: String(fn.mock.calls[0][0]), init: fn.mock.calls[0][1] as Init, headers: new Headers((fn.mock.calls[0][1] as Init).headers) });

beforeEach(() => {
  process.env.STOREFRONT_API_BASE_URL = "http://edge.test:5200/";
  process.env.STOREFRONT_WEB_CALLER_KEY = KEY;
});
afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.STOREFRONT_API_BASE_URL;
  delete process.env.STOREFRONT_WEB_CALLER_KEY;
});

describe("storefrontGet request", () => {
  it("cached call: caller key, no client IP, 300 s revalidate and tags", async () => {
    const fn = mockFetch(json(ok(CATEGORIES)));
    await storefrontGet("/api/web/catalog/categories", { cache: "cached", tags: ["categories", "catalog"] });
    const { url, init, headers } = call(fn);
    expect(url).toBe("http://edge.test:5200/api/web/catalog/categories");
    expect(headers.get("X-Web-Caller-Key")).toBe(KEY);
    expect(headers.has("X-Client-IP")).toBe(false);
    expect(init.next).toEqual({ revalidate: 300, tags: ["categories", "catalog"] });
    expect(init.cache).toBeUndefined();
  });

  it("cached call never sends an IP, even if one is smuggled in", async () => {
    const fn = mockFetch(json(ok([])));
    await storefrontGet("/x", { cache: "cached", tags: ["catalog"], clientIp: "1.2.3.4" } as never);
    expect(call(fn).headers.has("X-Client-IP")).toBe(false);
  });

  it("no-store call: caller key, client IP, cache no-store and no next options", async () => {
    const fn = mockFetch(json(ok({})));
    await storefrontGet("/api/web/content/preview", { cache: "no-store", clientIp: "2001:db8::1", query: { token: "t" } });
    const { url, init, headers } = call(fn);
    expect(url).toBe("http://edge.test:5200/api/web/content/preview?token=t");
    expect(headers.get("X-Web-Caller-Key")).toBe(KEY);
    expect(headers.get("X-Client-IP")).toBe("2001:db8::1");
    expect(init.cache).toBe("no-store");
    expect(init.next).toBeUndefined();
  });

  it("no-store call without a known IP omits the header", async () => {
    const fn = mockFetch(json(ok({})));
    await storefrontGet("/x", { cache: "no-store", clientIp: null });
    expect(call(fn).headers.has("X-Client-IP")).toBe(false);
  });

  it("repeats array query params and drops empty values", () => {
    expect(buildQueryString({ cat: ["balo", "vali"], price: ["lt50k"], q: "", sort: undefined, page: 2 })).toBe("?cat=balo&cat=vali&price=lt50k&page=2");
    expect(buildQueryString({})).toBe("");
  });
});

describe("storefrontGet envelope", () => {
  it("returns data on success", async () => {
    mockFetch(json(ok(CATEGORIES)));
    await expect(storefrontGet("/x", { cache: "cached", tags: [] })).resolves.toEqual({ ok: true, data: CATEGORIES });
  });

  it.each(["WebProductNotFound", "WebProductNoLongerAvailable", "WebProductUnavailable", "WebCategoryNotFound", "WebContentNotFound", "WebContentPreviewInvalid", "ValidationFailed"])("returns business code %s", async (code) => {
    mockFetch(json(fail(code)));
    await expect(storefrontGet("/x", { cache: "cached", tags: [] })).resolves.toEqual({ ok: false, code });
  });
});

describe("storefrontGet throws StorefrontUnavailableError", () => {
  const expectUnavailable = async () => expect(storefrontGet("/x", { cache: "cached", tags: [] })).rejects.toBeInstanceOf(StorefrontUnavailableError);

  it("when env is missing", async () => {
    delete process.env.STOREFRONT_WEB_CALLER_KEY;
    const fn = mockFetch(json(ok({})));
    await expectUnavailable();
    expect(fn).not.toHaveBeenCalled();
  });
  it("when the base URL is not http(s)", async () => {
    process.env.STOREFRONT_API_BASE_URL = "ftp://edge";
    mockFetch(json(ok({})));
    await expectUnavailable();
  });
  it("on a network error", async () => {
    mockFetch(() => Promise.reject(new TypeError("fetch failed")));
    await expectUnavailable();
  });
  it.each([401, 413, 429, 503, 500, 404])("on HTTP %i", async (status) => {
    mockFetch(json(fail("RateLimited"), status));
    await expectUnavailable();
  });
  it.each(["InternalError", "UpstreamUnavailable", "RateLimited", "WebCallerUnauthorized"])("on code %s at 200", async (code) => {
    mockFetch(json(fail(code)));
    await expectUnavailable();
  });
  it("on a non-JSON body", async () => {
    mockFetch(new Response("<html>oops</html>", { status: 200 }));
    await expectUnavailable();
  });
  it("on an error without a code", async () => {
    mockFetch(json({ data: null, error: { message: "x" } }));
    await expectUnavailable();
  });
  it("on a success without data", async () => {
    mockFetch(json({ data: null, error: null }));
    await expectUnavailable();
  });
  it("never leaks the caller key in the error", async () => {
    mockFetch(json(fail("InternalError")));
    const error = await storefrontGet("/x", { cache: "cached", tags: [] }).catch((e: unknown) => e);
    expect(String((error as Error).message)).not.toContain(KEY);
  });
});

describe("storefrontFetchRaw", () => {
  it("sends key and IP with no-store", async () => {
    const fn = mockFetch(new Response("png", { status: 200, headers: { "Content-Type": "image/png" } }));
    const res = await storefrontFetchRaw("/api/web/content/images/abc", { clientIp: "1.2.3.4", accept: "image/*" });
    expect(res.status).toBe(200);
    const { init, headers } = call(fn);
    expect(headers.get("X-Web-Caller-Key")).toBe(KEY);
    expect(headers.get("X-Client-IP")).toBe("1.2.3.4");
    expect(init.cache).toBe("no-store");
  });
  it("throws on a network error", async () => {
    mockFetch(() => Promise.reject(new Error("down")));
    await expect(storefrontFetchRaw("/x")).rejects.toBeInstanceOf(StorefrontUnavailableError);
  });
});

describe("storefrontGet cached revalidate", () => {
  it("uses a per-request revalidate when given", async () => {
    const fn = mockFetch(json(ok({ units: [] })));
    await storefrontGet("/api/web/admin-units", { cache: "cached", tags: ["admin-units"], revalidate: 86400 });
    expect(call(fn).init.next).toEqual({ revalidate: 86400, tags: ["admin-units"] });
  });
});

describe("storefrontPost", () => {
  it("POSTs JSON with the caller key, client IP and no-store", async () => {
    const fn = mockFetch(json(ok({ code: "FB-AAAA1111" })));
    const body = { lines: [{ itemId: 1, modelId: 2, quantity: 3 }], provinceCode: "79", wardCode: "26734" };
    await expect(storefrontPost("/api/web/checkout/quote", body, { clientIp: "1.2.3.4" })).resolves.toEqual({ ok: true, data: { code: "FB-AAAA1111" } });
    const { url, init, headers } = call(fn);
    expect(url).toBe("http://edge.test:5200/api/web/checkout/quote");
    expect(init.method).toBe("POST");
    expect(init.cache).toBe("no-store");
    expect(init.next).toBeUndefined();
    expect(JSON.parse(String(init.body))).toEqual(body);
    expect(headers.get("Content-Type")).toBe("application/json");
    expect(headers.get("X-Web-Caller-Key")).toBe(KEY);
    expect(headers.get("X-Client-IP")).toBe("1.2.3.4");
  });

  it("omits X-Client-IP when unknown", async () => {
    const fn = mockFetch(json(ok({})));
    await storefrontPost("/x", {}, { clientIp: null });
    expect(call(fn).headers.has("X-Client-IP")).toBe(false);
  });

  it("keeps the error details of a business refusal", async () => {
    const details = [{ message: "m", messageParams: { field: "invoice.taxCode" } }, { message: "m", messageParams: { index: 0, itemId: 123, modelId: 1 } }];
    mockFetch(json(fail("ValidationFailed", "x", details)));
    await expect(storefrontPost("/x", {})).resolves.toEqual({ ok: false, code: "ValidationFailed", details });
  });

  it("returns a refusal without details as just the code", async () => {
    mockFetch(json(fail("PriceChanged")));
    await expect(storefrontPost("/x", {})).resolves.toEqual({ ok: false, code: "PriceChanged" });
  });

  it("throws a rate-limit error on HTTP 429, with Retry-After seconds", async () => {
    mockFetch(new Response(JSON.stringify(fail("RateLimited")), { status: 429, headers: { "Retry-After": "60" } }));
    const error = await storefrontPost("/x", {}).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(StorefrontUnavailableError);
    expect(isRateLimited(error)).toBe(true);
    expect((error as StorefrontUnavailableError).retryAfterSeconds).toBe(60);
    expect((error as StorefrontUnavailableError).status).toBe(429);
  });

  it("throws a rate-limit error on RateLimited at 200", async () => {
    mockFetch(json(fail("RateLimited")));
    expect(isRateLimited(await storefrontPost("/x", {}).catch((e: unknown) => e))).toBe(true);
  });

  it("GET 429 is a rate limit too", async () => {
    mockFetch(json(fail("RateLimited"), 429));
    expect(isRateLimited(await storefrontGet("/x", { cache: "no-store" }).catch((e: unknown) => e))).toBe(true);
  });

  it.each([401, 413, 503])("HTTP %i is an outage, not a rate limit", async (status) => {
    mockFetch(json(fail("UpstreamUnavailable"), status));
    const error = await storefrontPost("/x", {}).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(StorefrontUnavailableError);
    expect(isRateLimited(error)).toBe(false);
  });

  it("throws without a fetch when env is missing", async () => {
    delete process.env.STOREFRONT_API_BASE_URL;
    const fn = mockFetch(json(ok({})));
    await expect(storefrontPost("/x", {})).rejects.toBeInstanceOf(StorefrontUnavailableError);
    expect(fn).not.toHaveBeenCalled();
  });

  it("throws on a network error", async () => {
    mockFetch(() => Promise.reject(new TypeError("fetch failed")));
    await expect(storefrontPost("/x", {})).rejects.toBeInstanceOf(StorefrontUnavailableError);
  });
});
