import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { catalogPage, ok } from "./__fixtures__/web";

vi.mock("next/server", () => ({ connection: async () => undefined }));
const { fetchCategories, fetchProduct, fetchProducts, fetchProductState, fetchPreview, fetchSettings } = await import("./api");
const { sanitizeListingParams } = await import("./listing");

type Init = RequestInit & { next?: { revalidate?: number; tags?: string[] } };
let fn: ReturnType<typeof vi.fn>;
const last = () => ({ url: new URL(String(fn.mock.calls.at(-1)![0])), init: fn.mock.calls.at(-1)![1] as Init, headers: new Headers((fn.mock.calls.at(-1)![1] as Init).headers) });

beforeEach(() => {
  process.env.STOREFRONT_API_BASE_URL = "http://edge.test";
  process.env.STOREFRONT_WEB_CALLER_KEY = "k".repeat(40);
  fn = vi.fn(async () => new Response(JSON.stringify(ok(catalogPage(1, 24))), { status: 200 }));
  vi.stubGlobal("fetch", fn);
});
afterEach(() => vi.unstubAllGlobals());

describe("typed fetchers", () => {
  it("listing without q is cached under catalog with repeated params and no IP", async () => {
    await fetchProducts(sanitizeListingParams({ cat: ["balo", "vali"], price: ["lt50k", "gte1m"], sort: "price-asc", page: "2" }), { clientIp: "1.2.3.4" });
    const { url, init, headers } = last();
    expect(url.pathname).toBe("/api/web/catalog/products");
    expect(url.searchParams.getAll("cat")).toEqual(["balo", "vali"]);
    expect(url.searchParams.getAll("price")).toEqual(["lt50k", "gte1m"]);
    expect(url.searchParams.get("sort")).toBe("price-asc");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("pageSize")).toBe("24");
    expect(init.next).toEqual({ revalidate: 300, tags: ["catalog"] });
    expect(headers.has("X-Client-IP")).toBe(false);
  });

  it("search (q) is no-store and carries the visitor IP", async () => {
    await fetchProducts(sanitizeListingParams({ q: "balo" }), { clientIp: "1.2.3.4" });
    const { url, init, headers } = last();
    expect(url.searchParams.get("q")).toBe("balo");
    expect(init.cache).toBe("no-store");
    expect(init.next).toBeUndefined();
    expect(headers.get("X-Client-IP")).toBe("1.2.3.4");
  });

  it("product detail is cached with catalog and product tags", async () => {
    await fetchProduct(123);
    expect(last().url.pathname).toBe("/api/web/catalog/products/123");
    expect(last().init.next).toEqual({ revalidate: 300, tags: ["catalog", "product:123"] });
  });

  it("product state for proxy is no-store with the IP", async () => {
    await fetchProductState(123, "9.9.9.9");
    expect(last().init.cache).toBe("no-store");
    expect(last().headers.get("X-Client-IP")).toBe("9.9.9.9");
  });

  it("categories and settings are cached and tagged", async () => {
    await fetchCategories();
    expect(last().init.next?.tags).toEqual(["categories", "catalog"]);
    await fetchSettings();
    expect(last().init.next?.tags).toEqual(["settings", "content"]);
  });

  it("preview is no-store with the token and IP", async () => {
    await fetchPreview("abc", "1.2.3.4");
    const { url, init, headers } = last();
    expect(url.searchParams.get("token")).toBe("abc");
    expect(init.cache).toBe("no-store");
    expect(headers.get("X-Client-IP")).toBe("1.2.3.4");
  });
});
