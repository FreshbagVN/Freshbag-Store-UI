import { describe, expect, it } from "vitest";
import { resolveContentImage, resolveContentImageAbsolute } from "./images";
import { IMAGE_GUID } from "./__fixtures__/web";

describe("resolveContentImage", () => {
  it("maps content images to the /media proxy", () => {
    expect(resolveContentImage(`/api/web/content/images/${IMAGE_GUID}`)).toBe(`/media/${IMAGE_GUID}`);
    expect(resolveContentImage(`/api/web/content/images/${IMAGE_GUID.toUpperCase()}`)).toBe(`/media/${IMAGE_GUID}`);
  });
  it("passes absolute http(s) URLs through", () => {
    expect(resolveContentImage("https://cf.shopee.vn/file/abc")).toBe("https://cf.shopee.vn/file/abc");
    expect(resolveContentImage("http://example.com/a.png")).toBe("http://example.com/a.png");
  });
  it.each([null, undefined, "", "/api/web/content/images/not-a-guid", "/api/web/content/images/", "/other/path.png", "javascript:alert(1)", "data:image/png;base64,xx", "//evil.example/a.png", `/api/web/content/images/${IMAGE_GUID}/x`])("returns null for %s", (value) => {
    expect(resolveContentImage(value)).toBeNull();
  });
  it("has an absolute variant for OG", () => {
    expect(resolveContentImageAbsolute(`/api/web/content/images/${IMAGE_GUID}`)).toMatch(new RegExp(`^https://[^/]+/media/${IMAGE_GUID}$`));
    expect(resolveContentImageAbsolute("https://cf.shopee.vn/file/abc")).toBe("https://cf.shopee.vn/file/abc");
    expect(resolveContentImageAbsolute(null)).toBeNull();
  });
});
