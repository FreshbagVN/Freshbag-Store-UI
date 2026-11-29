import { describe, expect, it } from "vitest";
import { parseProductSegment, productPath } from "./slug";

describe("parseProductSegment", () => {
  it("parses slug-id", () => {
    expect(parseProductSegment("balo-x-123")).toEqual({ itemId: 123, slug: "balo-x" });
    expect(parseProductSegment("balo-9985-29655421704")).toEqual({ itemId: 29655421704, slug: "balo-9985" });
  });
  it("parses a bare id", () => {
    expect(parseProductSegment("123")).toEqual({ itemId: 123, slug: null });
  });
  it.each(["", "abc", "balo-x", "balo-x-0", "0", "-123", "balo-x-12a", "balo-x-99999999999999999", "123-"])("rejects %s", (segment) => {
    expect(parseProductSegment(segment)).toBeNull();
  });
});

describe("productPath", () => {
  it("builds the canonical path", () => {
    expect(productPath("balo-x", 123)).toBe("/san-pham/balo-x-123");
    expect(productPath("", 123)).toBe("/san-pham/123");
    expect(productPath(null, 123)).toBe("/san-pham/123");
  });
  it("round-trips through the parser", () => {
    expect(parseProductSegment(productPath("tui-deo-cheo-u03", 44086486704).slice("/san-pham/".length))).toEqual({ itemId: 44086486704, slug: "tui-deo-cheo-u03" });
  });
});
