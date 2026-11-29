import { beforeEach, describe, expect, it, vi } from "vitest";
import { StorefrontUnavailableError } from "@/lib/storefront/errors";
import { IMAGE_GUID } from "@/lib/storefront/__fixtures__/web";

const storefrontFetchRaw = vi.fn();
vi.mock("@/lib/storefront/client", () => ({ storefrontFetchRaw }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
const { GET } = await import("./route");

const get = (id: string) => GET(new Request(`http://localhost/media/${id}`), { params: Promise.resolve({ id }) } as never);

beforeEach(() => { storefrontFetchRaw.mockReset(); });

describe("GET /media/[id]", () => {
  it("404s a bad guid without an upstream call", async () => {
    expect((await get("not-a-guid")).status).toBe(404);
    expect(storefrontFetchRaw).not.toHaveBeenCalled();
  });

  it("maps upstream 404 to 404", async () => {
    storefrontFetchRaw.mockResolvedValue(new Response("", { status: 404 }));
    expect((await get(IMAGE_GUID)).status).toBe(404);
  });

  it.each([
    ["upstream 500", () => Promise.resolve(new Response("boom", { status: 500, headers: { "Content-Type": "text/plain" } }))],
    ["disallowed content type", () => Promise.resolve(new Response("<svg/>", { status: 200, headers: { "Content-Type": "image/svg+xml" } }))],
    ["transport failure", () => Promise.reject(new StorefrontUnavailableError("network error"))],
  ])("returns 502 on %s", async (_label, impl) => {
    storefrontFetchRaw.mockImplementation(impl);
    expect((await get(IMAGE_GUID)).status).toBe(502);
  });

  it.each(["image/png", "image/jpeg", "image/webp"])("streams %s with the immutable cache header", async (type) => {
    storefrontFetchRaw.mockResolvedValue(new Response("bytes", { status: 200, headers: { "Content-Type": type } }));
    const res = await get(IMAGE_GUID);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe(type);
    expect(res.headers.get("cache-control")).toBe("public, max-age=31536000, immutable");
    expect(await res.text()).toBe("bytes");
    expect(storefrontFetchRaw).toHaveBeenCalledWith(`/api/web/content/images/${IMAGE_GUID}`, expect.objectContaining({ accept: "image/*" }));
  });
});
