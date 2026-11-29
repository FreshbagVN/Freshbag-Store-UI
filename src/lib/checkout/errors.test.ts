import { describe, expect, it } from "vitest";
import { CHECKOUT_MESSAGES, checkoutMessage, fieldErrors, fieldKey, lineStateLabel, outOfStockLines, QUOTE_CART_INVALID_MESSAGE, quoteRefusalMessage } from "./errors";

const QUOTE_CODES = ["CodLimitExceeded", "ParcelTooHeavy", "AddressInvalid", "ShippingAddressUnsupported", "ShippingUnavailable", "SenderAddressMissing"];
const PLACE_CODES = ["PriceChanged", "OrderingClosed", "OpenOrderCapReached", "OutOfStock", "ConsentRequired", "ConsentOutdated", "ClientOrderKeyReused", "AddressInvalid", "ValidationFailed"];
const LOOKUP_CODES = ["OrderNotFound"];
const ALL = [...new Set([...QUOTE_CODES, ...PLACE_CODES, ...LOOKUP_CODES, "RateLimited", "unavailable"])];

describe("checkoutMessage", () => {
  it.each(ALL)("has its own Vietnamese copy for %s", (code) => {
    expect(checkoutMessage(code)).toBe(CHECKOUT_MESSAGES[code as keyof typeof CHECKOUT_MESSAGES]);
    expect(checkoutMessage(code)).not.toBe(CHECKOUT_MESSAGES.unknown);
  });

  it("gives every code a distinct message", () => {
    const messages = ALL.map(checkoutMessage);
    expect(new Set(messages).size).toBe(messages.length);
  });

  it("rate limit says to retry in a few minutes; outage says the system is interrupted", () => {
    expect(checkoutMessage("RateLimited")).toContain("Thử lại sau ít phút");
    expect(checkoutMessage("unavailable")).toContain("Hệ thống tạm thời gián đoạn");
  });

  it.each([undefined, null, "", "SomethingNew", "toString", "__proto__"])("falls back to unknown for %s", (code) => {
    expect(checkoutMessage(code as string)).toBe(CHECKOUT_MESSAGES.unknown);
  });

  it("separates address problems, courier outage and limits", () => {
    const [address, unsupported, courier, limit] = ["AddressInvalid", "ShippingAddressUnsupported", "ShippingUnavailable", "CodLimitExceeded"].map(checkoutMessage);
    expect(address).toMatch(/Địa chỉ/);
    expect(unsupported).toMatch(/chưa giao được/);
    expect(courier).toMatch(/gián đoạn/);
    expect(limit).toMatch(/20\.000\.000/);
  });
});

describe("fieldKey / fieldErrors", () => {
  it.each([
    ["phone", "phone"],
    ["Phone", "phone"],
    ["$.phone", "phone"],
    ["PROVINCECODE", "provinceCode"],
    ["invoice.taxCode", "invoice.taxCode"],
    ["Invoice.TaxCode", "invoice.taxCode"],
    ["$.invoice.email", "invoice.email"],
    ["lines[2].quantity", "quantity"],
    ["lines[0]", "lines"],
    ["somethingElse", "somethingElse"],
  ])("%s → %s", (field, key) => {
    expect(fieldKey(field)).toBe(key);
  });

  it("maps details to Vietnamese field messages, first one wins, ignores line details", () => {
    const errors = fieldErrors([
      { messageParams: { field: "Invoice.TaxCode" } },
      { messageParams: { field: "PHONE" } },
      { messageParams: { field: "phone" } },
      { messageParams: { index: 0, itemId: 1, modelId: 2 } },
      { messageParams: null },
      { messageParams: { field: "mystery" } },
    ]);
    expect(Object.keys(errors).sort()).toEqual(["invoice.taxCode", "mystery", "phone"]);
    expect(errors["invoice.taxCode"]).toMatch(/10 hoặc 13/);
    expect(errors.mystery).toBe("Thông tin chưa hợp lệ.");
    expect(fieldErrors(null)).toEqual({});
  });
});

describe("outOfStockLines / lineStateLabel", () => {
  it("reads itemId/modelId/index from OutOfStock details", () => {
    expect(outOfStockLines([{ messageParams: { index: 1, itemId: 123, modelId: 4 } }, { messageParams: { field: "x" } }, { messageParams: { itemId: 9, modelId: 8 } }])).toEqual([
      { itemId: 123, modelId: 4, index: 1 },
      { itemId: 9, modelId: 8 },
    ]);
  });
  it("labels unavailable states", () => {
    expect(lineStateLabel("Available")).toBeNull();
    expect(lineStateLabel("OutOfStock")).toBe("Hết hàng");
    expect(lineStateLabel("NotSold")).toBe("Ngừng bán");
  });
});

describe("quoteRefusalMessage", () => {
  it("points a quote ValidationFailed at the cart, not at form fields", () => {
    expect(quoteRefusalMessage("ValidationFailed")).toBe(QUOTE_CART_INVALID_MESSAGE);
    expect(QUOTE_CART_INVALID_MESSAGE).toContain("giỏ hàng");
    expect(quoteRefusalMessage("ValidationFailed")).not.toBe(checkoutMessage("ValidationFailed"));
  });

  it("uses checkoutMessage for every other code", () => {
    expect(quoteRefusalMessage("ShippingUnavailable")).toBe(checkoutMessage("ShippingUnavailable"));
    expect(quoteRefusalMessage("Whatever")).toBe(CHECKOUT_MESSAGES.unknown);
  });
});
