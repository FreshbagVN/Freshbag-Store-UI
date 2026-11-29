import { describe, expect, it } from "vitest";
import { fieldErrors } from "./errors";
import { isEmail, isTaxCode, isVnMobile, normalizeOrderCode, normalizePhone, parseLookupRequest, parsePlaceRequest, parseQuoteRequest, validateCheckoutForm, type CheckoutForm } from "./validation";

const form: CheckoutForm = { name: "Nguyễn Văn A", phone: "0901 234 567", provinceCode: "79", wardCode: "26734", street: "1 Lê Lợi", note: "" };
const invoice = { buyerType: "Company" as const, taxCode: "0312345678", buyerName: "Công ty A", address: "1 Lê Lợi", email: "ketoan@a.vn" };
const fieldsOf = (details: { messageParams?: { field?: string } | null }[]) => details.map((d) => d.messageParams?.field);

describe("phone", () => {
  it.each(["0901234567", "090 123 4567", "0901.234.567", "090-123-4567", "+84901234567", "84901234567", "+84 32 123 4567", "0812345678", "0512345678", "0712345678"])("accepts %s", (p) => {
    expect(isVnMobile(p)).toBe(true);
  });
  it.each(["", "0201234567", "090123456", "09012345678", "0901234567x", "(090)1234567", "+1 901234567", "0612345678"])("rejects %s", (p) => {
    expect(isVnMobile(p)).toBe(false);
  });
  it("normalizes separators away", () => {
    expect(normalizePhone(" +84.901-234 567 ")).toBe("+84901234567");
  });
});

describe("tax code / email / order code", () => {
  it.each([["0312345678", true], ["0312345678001", true], ["031234567", false], ["03123456780", false], ["031234567800a", false]])("tax code %s → %s", (v, ok) => {
    expect(isTaxCode(v)).toBe(ok);
  });
  it.each([["a@b.vn", true], ["a b@c.vn", false], ["a@b", false], [`${"a".repeat(250)}@b.vn`, false]])("email %s → %s", (v, ok) => {
    expect(isEmail(v)).toBe(ok);
  });
  it("normalizes the lookup code", () => {
    expect(normalizeOrderCode("  fb-ab12cd34 ")).toBe("FB-AB12CD34");
    expect(normalizeOrderCode("FB-AB12CD3")).toBeNull();
    expect(normalizeOrderCode("FB-AB12CD34/../x")).toBeNull();
  });
});

describe("validateCheckoutForm", () => {
  it("passes a valid form, with or without invoice", () => {
    expect(validateCheckoutForm(form)).toEqual([]);
    expect(validateCheckoutForm({ ...form, invoice })).toEqual([]);
  });
  it("flags every bad field, invoice fields under invoice.*", () => {
    const details = validateCheckoutForm({ name: " ", phone: "123", provinceCode: "7", wardCode: "1234", street: "x".repeat(201), note: "x".repeat(501), invoice: { buyerType: "Other" as never, taxCode: "123", buyerName: "", address: "x".repeat(301), email: "bad" } });
    expect(fieldsOf(details)).toEqual(["name", "phone", "provinceCode", "wardCode", "street", "note", "invoice.buyerType", "invoice.taxCode", "invoice.buyerName", "invoice.address", "invoice.email"]);
    expect(Object.keys(fieldErrors(details))).toHaveLength(11);
  });
  it("enforces name ≤ 100", () => {
    expect(fieldsOf(validateCheckoutForm({ ...form, name: "x".repeat(101) }))).toEqual(["name"]);
  });
});

describe("parseQuoteRequest", () => {
  const ok = { lines: [{ itemId: 123, modelId: 1, quantity: 2 }], provinceCode: "79", wardCode: "26734" };
  it("accepts a valid request and drops extra fields", () => {
    expect(parseQuoteRequest({ ...ok, lines: [{ ...ok.lines[0], price: 1 }], extra: 1 })).toEqual({ ok: true, value: ok });
  });
  it.each([
    [null, ["lines"]],
    [{ ...ok, lines: [] }, ["lines"]],
    [{ ...ok, lines: Array.from({ length: 51 }, (_, i) => ({ itemId: i, modelId: 0, quantity: 1 })) }, ["lines"]],
    [{ ...ok, lines: [{ itemId: 1, modelId: 1, quantity: 0 }] }, ["lines[0].quantity"]],
    [{ ...ok, lines: [{ itemId: 1, modelId: 1, quantity: 1000 }] }, ["lines[0].quantity"]],
    [{ ...ok, lines: [{ itemId: 1, modelId: 1, quantity: 1 }, { itemId: 1, modelId: 1, quantity: 2 }] }, ["lines[1]"]],
    [{ ...ok, lines: [{ itemId: "1", modelId: 1, quantity: 1 }] }, ["lines[0]"]],
    [{ ...ok, provinceCode: "079", wardCode: "2673" }, ["provinceCode", "wardCode"]],
  ])("rejects %j", (input, fields) => {
    const result = parseQuoteRequest(input);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(fieldsOf(result.details)).toEqual(fields);
  });
});

describe("parsePlaceRequest", () => {
  const consent = { accepted: true, privacyVersion: 1, privacyContentHash: "p", termsVersion: 1, termsContentHash: "t" };
  const input = { clientOrderKey: "3f2504e0-4f89-41d3-9a0c-0305e82c3301", quoteToken: "qt-ok", ...form, note: "  giao giờ hành chính ", consent, invoice: null };
  it("normalizes a valid request", () => {
    const result = parsePlaceRequest({ ...input, name: "  Nguyễn Văn A ", extra: "x" });
    expect(result).toEqual({ ok: true, value: { clientOrderKey: input.clientOrderKey, quoteToken: "qt-ok", name: "Nguyễn Văn A", phone: "0901234567", provinceCode: "79", wardCode: "26734", street: "1 Lê Lợi", note: "giao giờ hành chính", consent, invoice: null } });
  });
  it("keeps consent with null pins (missing page → accepted:false is the edge's call)", () => {
    const c = { accepted: false, privacyVersion: 1, privacyContentHash: "p", termsVersion: null, termsContentHash: null };
    const result = parsePlaceRequest({ ...input, consent: c });
    expect(result.ok && result.value.consent).toEqual(c);
  });
  it("trims the invoice", () => {
    const result = parsePlaceRequest({ ...input, invoice: { ...invoice, buyerName: " Công ty A " } });
    expect(result.ok && result.value.invoice).toEqual(invoice);
  });
  it.each([
    [{ clientOrderKey: "short" }, "clientOrderKey"],
    [{ clientOrderKey: "has space in it" }, "clientOrderKey"],
    [{ quoteToken: "" }, "quoteToken"],
    [{ quoteToken: "x".repeat(4097) }, "quoteToken"],
    [{ consent: undefined }, "consent"],
    [{ consent: { accepted: "yes" } }, "consent"],
    [{ consent: { ...consent, privacyVersion: "1" } }, "consent"],
    [{ invoice: "yes" }, "invoice"],
    [{ invoice: { ...invoice, taxCode: "12" } }, "invoice.taxCode"],
    [{ note: 5 }, "note"],
    [{ phone: "12345" }, "phone"],
  ])("rejects %j", (patch, field) => {
    const result = parsePlaceRequest({ ...input, ...patch });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(fieldsOf(result.details)).toContain(field);
  });
  it("rejects a non-object", () => {
    expect(parsePlaceRequest("x").ok).toBe(false);
  });
});

describe("parseLookupRequest", () => {
  it("normalizes code and phone", () => {
    expect(parseLookupRequest(" fb-test0001", "+84 901.234.567")).toEqual({ ok: true, value: { code: "FB-TEST0001", phone: "+84901234567" } });
  });
  it("names bad fields", () => {
    const r = parseLookupRequest("FB-1", "12");
    expect(!r.ok && fieldsOf(r.details)).toEqual(["code", "phone"]);
  });
});
