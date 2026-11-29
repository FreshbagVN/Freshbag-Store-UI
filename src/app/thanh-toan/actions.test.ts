import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CHECKOUT_MESSAGES } from "@/lib/checkout/errors";
import { submitOrder } from "@/lib/checkout/flow";
import { clearOrderKey } from "@/lib/checkout/order-key";
import { buildConsent } from "@/lib/checkout/consent";
import { installFakeEdge, type FakeCall } from "@/lib/storefront/__fixtures__/fake-edge";
import { BAD_TAX_CODE, IDS, MISSING_PAGE_KEY, PHONES, QUOTE_TOKENS, WARDS } from "@/lib/storefront/__fixtures__/web";
import type { WebPlaceOrderRequestDto } from "@/lib/storefront/types";

const requestHeaders = { current: new Headers() };
vi.mock("next/headers", () => ({ headers: async () => requestHeaders.current }));
vi.mock("next/server", () => ({ connection: async () => undefined }));
const revalidateTag = vi.fn();
vi.mock("next/cache", () => ({ revalidateTag: (...args: unknown[]) => revalidateTag(...args) }));
const { placeOrder, quoteCart, refreshConsent } = await import("./actions");

const KEY = "k".repeat(40);
const lines = [{ itemId: IDS.ok, modelId: 1, quantity: 2 }];
const address = { provinceCode: "79", wardCode: WARDS.ok };
const consent = { accepted: true, privacyVersion: 1, privacyContentHash: "hash-chinh-sach-bao-mat", termsVersion: 1, termsContentHash: "h" };
const placeBody = (patch: Partial<WebPlaceOrderRequestDto> = {}): WebPlaceOrderRequestDto => ({ clientOrderKey: "3f2504e0-4f89-41d3-9a0c-0305e82c3301", quoteToken: QUOTE_TOKENS.ok, name: "Nguyễn Văn A", phone: "0901 234 567", ...address, street: "1 Lê Lợi", note: null, consent, invoice: null, ...patch });

let edge: ReturnType<typeof installFakeEdge>;
beforeEach(() => {
  process.env.STOREFRONT_API_BASE_URL = "http://edge.test";
  process.env.STOREFRONT_WEB_CALLER_KEY = KEY;
  process.env.STOREFRONT_CLIENT_IP_HEADER = "x-real-ip";
  requestHeaders.current = new Headers({ "x-real-ip": "203.0.113.7", "x-client-ip": "6.6.6.6" });
  edge = installFakeEdge();
  revalidateTag.mockReset();
  clearOrderKey(null);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  delete process.env.STOREFRONT_API_BASE_URL;
  delete process.env.STOREFRONT_WEB_CALLER_KEY;
  delete process.env.STOREFRONT_CLIENT_IP_HEADER;
});

const lastCall = (): FakeCall => edge.calls.at(-1)!;

describe("quoteCart", () => {
  it("happy path: server prices, fee, total and a token; key + IP forwarded, no-store", async () => {
    const result = await quoteCart({ lines, ...address });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.quote).toMatchObject({ subtotal: 300000, shippingFee: 30000, total: 330000, quoteToken: "qt-ok" });
    expect(result.quote.expiresUtc).toBeTruthy();
    const call = lastCall();
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Web-Caller-Key")).toBe(KEY);
    expect(call.headers.get("X-Client-IP")).toBe("203.0.113.7");
    expect(call.init.cache).toBe("no-store");
    expect(call.body).toEqual({ lines, ...address });
  });

  it("sends no X-Client-IP without the header env (and never trusts a client-sent one)", async () => {
    delete process.env.STOREFRONT_CLIENT_IP_HEADER;
    await quoteCart({ lines, ...address });
    expect(lastCall().headers.has("X-Client-IP")).toBe(false);
  });

  it("unavailable line: flagged state, no token, no error", async () => {
    const result = await quoteCart({ lines: [...lines, { itemId: IDS.outOfStock, modelId: 11, quantity: 1 }, { itemId: 42, modelId: 1, quantity: 1 }], ...address });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.quote.lines.map((l) => l.state)).toEqual(["Available", "OutOfStock", "NotSold"]);
    expect(result.quote.quoteToken).toBeNull();
    expect(result.quote.total).toBeNull();
    expect(result.quote.shippingFee).toBeNull();
  });

  it.each([
    [WARDS.unsupported, "ShippingAddressUnsupported"],
    [WARDS.shippingDown, "ShippingUnavailable"],
    ["00004", "AddressInvalid"],
  ])("ward %s → refused %s", async (wardCode, code) => {
    await expect(quoteCart({ lines, provinceCode: "79", wardCode })).resolves.toEqual({ ok: false, kind: "refused", code, details: [] });
  });

  it("edge 503 → unavailable", async () => {
    await expect(quoteCart({ lines, provinceCode: "79", wardCode: WARDS.outage })).resolves.toEqual({ ok: false, kind: "unavailable" });
  });

  it("invalid input → ValidationFailed with field details and no edge call", async () => {
    const result = await quoteCart({ lines: [], provinceCode: "7", wardCode: "x" });
    expect(result).toMatchObject({ ok: false, kind: "refused", code: "ValidationFailed" });
    expect(edge.fn).not.toHaveBeenCalled();
  });

  it.each([
    ["missing env", () => { delete process.env.STOREFRONT_WEB_CALLER_KEY; }],
    ["network error", () => vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("fetch failed"); }))],
    ["non-JSON body", () => vi.stubGlobal("fetch", vi.fn(async () => new Response("<html>", { status: 200 })))],
  ])("%s → unavailable (never throws)", async (_label, arrange) => {
    arrange();
    await expect(quoteCart({ lines, ...address })).resolves.toEqual({ ok: false, kind: "unavailable" });
  });

  it("429 → rate-limited with Retry-After", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ data: null, error: { code: "RateLimited", message: "x" } }), { status: 429, headers: { "Retry-After": "30" } })));
    await expect(quoteCart({ lines, ...address })).resolves.toEqual({ ok: false, kind: "rate-limited", retryAfterSeconds: 30 });
  });

  it.each(["CodLimitExceeded", "ParcelTooHeavy", "SenderAddressMissing"])("passes the business code %s through", async (code) => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ data: null, error: { code, message: "x" } }), { status: 200 })));
    const result = await quoteCart({ lines, ...address });
    expect(result).toEqual({ ok: false, kind: "refused", code, details: [] });
    expect(CHECKOUT_MESSAGES).toHaveProperty(code);
  });
});

describe("placeOrder", () => {
  it("happy path: normalized body, key + IP", async () => {
    const result = await placeOrder(placeBody({ name: "  Nguyễn Văn A  " }));
    expect(result).toMatchObject({ ok: true, order: { code: "FB-WEB00001", statusLabel: "Chờ xác nhận" } });
    const call = lastCall();
    expect(call.url.pathname).toBe("/api/web/orders");
    expect(call.headers.get("X-Web-Caller-Key")).toBe(KEY);
    expect(call.headers.get("X-Client-IP")).toBe("203.0.113.7");
    expect(call.body).toMatchObject({ name: "Nguyễn Văn A", phone: "0901234567" });
  });

  it.each([
    [{ quoteToken: QUOTE_TOKENS.expired }, "PriceChanged"],
    [{ quoteToken: QUOTE_TOKENS.outOfStock }, "OutOfStock"],
    [{ phone: PHONES.capReached }, "OpenOrderCapReached"],
    [{ phone: PHONES.closed }, "OrderingClosed"],
    [{ phone: PHONES.consentOutdated }, "ConsentOutdated"],
  ])("%j → refused %s", async (patch, code) => {
    const result = await placeOrder(placeBody(patch));
    expect(result).toMatchObject({ ok: false, kind: "refused", code });
  });

  it("OutOfStock keeps the line details", async () => {
    const result = await placeOrder(placeBody({ quoteToken: QUOTE_TOKENS.outOfStock }));
    expect(result).toEqual({ ok: false, kind: "refused", code: "OutOfStock", details: [{ message: "zalo.errors.OutOfStock", messageParams: { index: 0, itemId: IDS.ok, modelId: 1 } }] });
  });

  it("server ValidationFailed keeps field details (edge casing)", async () => {
    const result = await placeOrder(placeBody({ invoice: { buyerType: "Company", taxCode: BAD_TAX_CODE, buyerName: "A", address: "B", email: "a@b.vn" } }));
    expect(result).toMatchObject({ ok: false, kind: "refused", code: "ValidationFailed", details: [{ messageParams: { field: "Invoice.TaxCode" } }] });
  });

  it("a bad e-invoice tax code fails locally with no edge call", async () => {
    const result = await placeOrder(placeBody({ invoice: { buyerType: "Company", taxCode: "123", buyerName: "A", address: "B", email: "bad" } }));
    expect(result).toMatchObject({ ok: false, kind: "refused", code: "ValidationFailed" });
    expect(!result.ok && result.kind === "refused" && result.details.map((d) => d.messageParams?.field)).toEqual(["invoice.taxCode", "invoice.email"]);
    expect(edge.fn).not.toHaveBeenCalled();
  });

  it("missing env → unavailable", async () => {
    delete process.env.STOREFRONT_API_BASE_URL;
    await expect(placeOrder(placeBody())).resolves.toEqual({ ok: false, kind: "unavailable" });
  });

  it("through submitOrder: PriceChanged re-quotes (same lines/address) and does not place again", async () => {
    const storage = new Map<string, string>();
    const s = { getItem: (k: string) => storage.get(k) ?? null, setItem: (k: string, v: string) => void storage.set(k, v), removeItem: (k: string) => void storage.delete(k) };
    const { clientOrderKey: _k, ...body } = placeBody({ quoteToken: QUOTE_TOKENS.expired });
    void _k;
    const outcome = await submitOrder({ body, lines, place: placeOrder, quote: quoteCart, storage: s });
    expect(outcome).toMatchObject({ kind: "requoted", quote: { quoteToken: "qt-ok" } });
    expect(edge.calls.map((c) => c.url.pathname)).toEqual(["/api/web/orders", "/api/web/checkout/quote"]);
    expect(edge.calls[1].body).toEqual({ lines, ...address });

    const again = await submitOrder({ body: { ...body, quoteToken: QUOTE_TOKENS.ok }, lines, place: placeOrder, quote: quoteCart, storage: s });
    expect(again).toMatchObject({ kind: "placed" });
    expect((edge.calls[2].body as WebPlaceOrderRequestDto).clientOrderKey).not.toBe((edge.calls[0].body as WebPlaceOrderRequestDto).clientOrderKey);
  });

  it("consent from a missing terms page goes out as accepted:false (the mock still places)", async () => {
    const result = await placeOrder(placeBody({ consent: buildConsent(true, { version: 1, contentHash: "p" }, null) }));
    expect(result.ok).toBe(true);
    expect((lastCall().body as WebPlaceOrderRequestDto).consent.accepted).toBe(false);
  });
});

describe("refreshConsent", () => {
  it("reads both pages uncached with the IP; missing terms page → null pin", async () => {
    const result = await refreshConsent();
    expect(result).toEqual({ ok: true, privacy: { version: 1, contentHash: "hash-chinh-sach-bao-mat" }, terms: null });
    const live = edge.calls.filter((c) => c.init.cache === "no-store");
    expect(live.map((c) => c.url.pathname).sort()).toEqual([`/api/web/content/pages/${MISSING_PAGE_KEY}`, "/api/web/content/pages/chinh-sach-bao-mat"].sort());
    expect(live.every((c) => c.headers.get("X-Client-IP") === "203.0.113.7")).toBe(true);
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("marks the content tag stale when the live pins differ from the cached ones", async () => {
    let n = 0;
    edge = installFakeEdge();
    const base = edge.fn.getMockImplementation()!;
    edge.fn.mockImplementation(async (input, init) => {
      const res = await base(input, init);
      if (init?.cache !== "no-store") return res;
      n += 1;
      const env = await res.json();
      return new Response(JSON.stringify(env.data ? { ...env, data: { ...env.data, version: 2, contentHash: "new" } } : env), { status: 200 });
    });
    const result = await refreshConsent();
    expect(n).toBe(2);
    expect(result).toMatchObject({ ok: true, privacy: { version: 2, contentHash: "new" } });
    expect(revalidateTag).toHaveBeenCalledWith("content", "max");
  });

  it("outage → unavailable; 429 → rate-limited", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 503 })));
    await expect(refreshConsent()).resolves.toEqual({ ok: false, kind: "unavailable" });
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 429 })));
    await expect(refreshConsent()).resolves.toEqual({ ok: false, kind: "rate-limited" });
  });
});
