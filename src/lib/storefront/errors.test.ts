import { describe, expect, it } from "vitest";
import { classifyErrorCode } from "./errors";

describe("classifyErrorCode", () => {
  it.each([
    ["WebProductNotFound", "not-found"],
    ["WebCategoryNotFound", "not-found"],
    ["WebContentNotFound", "not-found"],
    ["WebContentPreviewInvalid", "not-found"],
    ["WebProductNoLongerAvailable", "gone"],
    ["WebProductUnavailable", "unavailable"],
    ["ValidationFailed", "invalid"],
  ])("%s → %s", (code, kind) => {
    expect(classifyErrorCode(code)).toEqual({ kind });
  });

  it("returns null for unknown codes and never matches on message-like text", () => {
    expect(classifyErrorCode("OrderingClosed")).toBeNull();
    expect(classifyErrorCode("webproductnotfound")).toBeNull();
    expect(classifyErrorCode("toString")).toBeNull();
    expect(classifyErrorCode("Sản phẩm không tồn tại")).toBeNull();
  });
});
