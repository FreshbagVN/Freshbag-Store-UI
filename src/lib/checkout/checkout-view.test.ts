import { describe, expect, it } from "vitest";
import type { WebCartQuoteDto } from "../storefront/types";
import { buildPlaceBody, canPlace, dateTimeLabel, EMPTY_INVOICE, expiryLabel, flaggedLines, invoiceOf, quoteLinesOf, quoteRequestOf, quoteSignature } from "./checkout-view";
import { orderFingerprint } from "./order-key";

const cart = [
  { item_id: 123, model_id: 1, qty: 2 },
  { item_id: 555, model_id: null, qty: 1 },
];
const pin = { version: 3, contentHash: "abc" };
const form = { name: "  Nguyễn A ", phone: "0901 234.567", provinceCode: "79", wardCode: "26734", street: " 1 Lê Lợi ", note: "  " };

describe("quoteLinesOf / quoteSignature", () => {
  it("maps a product without variants to model 0", () => {
    expect(quoteLinesOf(cart)).toEqual([
      { itemId: 123, modelId: 1, quantity: 2 },
      { itemId: 555, modelId: 0, quantity: 1 },
    ]);
  });

  it("is null until the cart has lines and a province + ward are chosen", () => {
    expect(quoteSignature([], "79", "26734")).toBeNull();
    expect(quoteSignature(cart, "", "")).toBeNull();
    expect(quoteSignature(cart, "79", "")).toBeNull();
    expect(quoteSignature(cart, "79", "26734")).not.toBeNull();
  });

  it("changes when the cart or the address changes", () => {
    const base = quoteSignature(cart, "79", "26734");
    expect(quoteSignature([{ ...cart[0], qty: 3 }, cart[1]], "79", "26734")).not.toBe(base);
    expect(quoteSignature(cart, "79", "26737")).not.toBe(base);
    expect(quoteSignature(cart.map((l) => ({ ...l })), "79", "26734")).toBe(base);
  });

  it("turns back into the quote request", () => {
    expect(quoteRequestOf(quoteSignature(cart, "79", "26734")!)).toEqual({ lines: quoteLinesOf(cart), provinceCode: "79", wardCode: "26734" });
  });
});

describe("flaggedLines", () => {
  const quote: WebCartQuoteDto = {
    lines: [
      { itemId: 123, modelId: 1, quantity: 2, name: "A", state: "Available" },
      { itemId: 124, modelId: 11, quantity: 1, name: "B", state: "OutOfStock" },
      { itemId: 125, modelId: 0, quantity: 1, name: "C", state: "NotSold" },
    ],
    subtotal: 0,
    shippingFee: null,
    total: null,
    quoteToken: null,
  };

  it("flags quote lines that are not available", () => {
    expect([...flaggedLines(quote)]).toEqual([
      ["124:11", "Hết hàng"],
      ["125:0", "Ngừng bán"],
    ]);
  });

  it("flags the line named by an OutOfStock placement refusal, by pair and by index", () => {
    const ok: WebCartQuoteDto = { ...quote, lines: [quote.lines[0]] };
    expect(flaggedLines(ok, [{ itemId: 123, modelId: 1 }]).get("123:1")).toBe("Hết hàng");
    expect(flaggedLines(ok, [{ itemId: 9, modelId: 9, index: 0 }]).get("123:1")).toBe("Hết hàng");
    expect(flaggedLines(null).size).toBe(0);
  });
});

describe("labels", () => {
  it("formats the expiry and order dates in Vietnam time", () => {
    expect(expiryLabel("2026-11-29T01:15:00Z")).toBe("08:15");
    expect(expiryLabel(null)).toBeNull();
    expect(expiryLabel("not a date")).toBeNull();
    expect(dateTimeLabel("2026-11-25T02:00:00Z")).toContain("25/11/2026");
    expect(dateTimeLabel("2026-11-25T02:00:00Z")).toContain("09:00");
    expect(dateTimeLabel("x")).toBe("x");
  });
});

describe("buildPlaceBody", () => {
  const input = { form, invoiceEnabled: false, invoice: EMPTY_INVOICE, accepted: true, privacy: pin, terms: pin, quoteToken: "qt-ok" };

  it("normalizes the form and pins the consent pages", () => {
    expect(buildPlaceBody(input)).toEqual({
      quoteToken: "qt-ok",
      name: "Nguyễn A",
      phone: "0901234567",
      provinceCode: "79",
      wardCode: "26734",
      street: "1 Lê Lợi",
      note: null,
      consent: { accepted: true, privacyVersion: 3, privacyContentHash: "abc", termsVersion: 3, termsContentHash: "abc" },
      invoice: null,
    });
  });

  it("gives the same fingerprint for the same form typed differently, and a new one when the token changes", () => {
    const a = orderFingerprint(buildPlaceBody(input));
    expect(orderFingerprint(buildPlaceBody({ ...input, form: { ...form, phone: "0901-234-567", name: "Nguyễn A" } }))).toBe(a);
    expect(orderFingerprint(buildPlaceBody({ ...input, quoteToken: "qt-new" }))).not.toBe(a);
  });

  it("sends a missing pin as not accepted, and the invoice only when the toggle is on", () => {
    expect(buildPlaceBody({ ...input, terms: null }).consent.accepted).toBe(false);
    const invoice = { buyerType: "Individual" as const, taxCode: " 0312345678 ", buyerName: "A", address: "B", email: "a@b.vn " };
    expect(buildPlaceBody({ ...input, invoice }).invoice).toBeNull();
    expect(buildPlaceBody({ ...input, invoice, invoiceEnabled: true }).invoice).toEqual({ buyerType: "Individual", taxCode: "0312345678", buyerName: "A", address: "B", email: "a@b.vn" });
    expect(invoiceOf(false, invoice)).toBeNull();
  });
});

describe("canPlace", () => {
  const ready = { quoteToken: "qt-ok", quoteCurrent: true, flagged: 0, privacy: pin, terms: pin, busy: false };
  it("needs a current token, both pins, no flagged line and no submit in flight", () => {
    expect(canPlace(ready)).toBe(true);
    expect(canPlace({ ...ready, quoteToken: null })).toBe(false);
    expect(canPlace({ ...ready, quoteCurrent: false })).toBe(false);
    expect(canPlace({ ...ready, flagged: 1 })).toBe(false);
    expect(canPlace({ ...ready, terms: null })).toBe(false);
    expect(canPlace({ ...ready, busy: true })).toBe(false);
  });
});
