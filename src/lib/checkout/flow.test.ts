import { beforeEach, describe, expect, it, vi } from "vitest";
import type { WebCartQuoteDto, WebPlacedOrderDto, WebPlaceOrderRequestDto } from "../storefront/types";
import { submitOrder } from "./flow";
import { clearOrderKey, ORDER_KEY_STORAGE_KEY, type KeyStorage, type PlaceOrderBody } from "./order-key";
import type { PlaceOrderResult, QuoteCartResult } from "./results";

function memoryStorage(): KeyStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}

const body: PlaceOrderBody = {
  quoteToken: "qt-ok",
  name: "Nguyễn A",
  phone: "0901234567",
  provinceCode: "79",
  wardCode: "26734",
  street: "1 Lê Lợi",
  note: null,
  consent: { accepted: true, privacyVersion: 1, privacyContentHash: "p", termsVersion: 1, termsContentHash: "t" },
  invoice: null,
};
const lines = [{ itemId: 123, modelId: 1, quantity: 2 }];
const order: WebPlacedOrderDto = { code: "FB-WEB00001", status: "Placed", statusLabel: "Chờ xác nhận", subtotal: 300000, shippingFee: 30000, total: 330000, placedUtc: "2026-11-29T00:00:00Z" };
const quote: WebCartQuoteDto = { lines: [], subtotal: 320000, shippingFee: 30000, total: 350000, quoteToken: "qt-new", expiresUtc: "2026-11-29T00:15:00Z" };

let storage: ReturnType<typeof memoryStorage>;
let place: ReturnType<typeof vi.fn<(r: WebPlaceOrderRequestDto) => Promise<PlaceOrderResult>>>;
let quoteFn: ReturnType<typeof vi.fn<(r: unknown) => Promise<QuoteCartResult>>>;
const run = (b: PlaceOrderBody = body) => submitOrder({ body: b, lines, place, quote: quoteFn, storage });
const keyOf = (i: number) => place.mock.calls[i][0].clientOrderKey;

beforeEach(() => {
  storage = memoryStorage();
  clearOrderKey(null);
  place = vi.fn();
  quoteFn = vi.fn();
});

describe("submitOrder", () => {
  it("quote → place happy path clears the key", async () => {
    place.mockResolvedValue({ ok: true, order });
    await expect(run()).resolves.toEqual({ kind: "placed", order });
    expect(place).toHaveBeenCalledWith({ ...body, clientOrderKey: expect.stringMatching(/^[A-Za-z0-9-]{8,64}$/) });
    expect(storage.data.has(ORDER_KEY_STORAGE_KEY)).toBe(false);
    expect(quoteFn).not.toHaveBeenCalled();
  });

  it("a network failure then a retry of the same body reuses the key", async () => {
    place.mockRejectedValueOnce(new TypeError("Failed to fetch")).mockResolvedValueOnce({ ok: false, kind: "unavailable" }).mockResolvedValueOnce({ ok: true, order });
    expect((await run()).kind).toBe("unavailable");
    expect((await run({ ...body })).kind).toBe("unavailable");
    expect((await run({ ...body })).kind).toBe("placed");
    expect(keyOf(1)).toBe(keyOf(0));
    expect(keyOf(2)).toBe(keyOf(0));
  });

  it("a changed body rotates the key", async () => {
    place.mockResolvedValue({ ok: false, kind: "unavailable" });
    await run();
    await run({ ...body, street: "2 Lê Lợi" });
    expect(keyOf(1)).not.toBe(keyOf(0));
  });

  it("PriceChanged re-quotes with the same lines and address and never auto-places", async () => {
    place.mockResolvedValue({ ok: false, kind: "refused", code: "PriceChanged", details: [] });
    quoteFn.mockResolvedValue({ ok: true, quote });
    const outcome = await run();
    expect(outcome).toEqual({ kind: "requoted", quote, message: expect.stringContaining("thay đổi") });
    expect(quoteFn).toHaveBeenCalledWith({ lines, provinceCode: "79", wardCode: "26734" });
    expect(place).toHaveBeenCalledTimes(1);
  });

  it("PriceChanged with a failing re-quote reports the re-quote failure", async () => {
    place.mockResolvedValue({ ok: false, kind: "refused", code: "PriceChanged", details: [] });
    quoteFn.mockResolvedValueOnce({ ok: false, kind: "refused", code: "ShippingUnavailable", details: [] });
    expect(await run()).toMatchObject({ kind: "refused", code: "ShippingUnavailable", requoteFailure: { ok: false, kind: "refused", code: "ShippingUnavailable", details: [] } });
    quoteFn.mockResolvedValueOnce({ ok: false, kind: "rate-limited" });
    expect(await run()).toMatchObject({ kind: "rate-limited", requoteFailure: { ok: false, kind: "rate-limited" } });
    quoteFn.mockRejectedValueOnce(new Error("x"));
    expect(await run()).toMatchObject({ kind: "unavailable", requoteFailure: { ok: false, kind: "unavailable" } });
  });

  it("OutOfStock names the offending line", async () => {
    place.mockResolvedValue({ ok: false, kind: "refused", code: "OutOfStock", details: [{ messageParams: { index: 0, itemId: 123, modelId: 1 } }] });
    expect(await run()).toMatchObject({ kind: "refused", code: "OutOfStock", outOfStock: [{ itemId: 123, modelId: 1, index: 0 }] });
  });

  it("ValidationFailed maps fields case-insensitively", async () => {
    place.mockResolvedValue({ ok: false, kind: "refused", code: "ValidationFailed", details: [{ messageParams: { field: "Invoice.TaxCode" } }] });
    const outcome = await run();
    expect(outcome.kind === "refused" && Object.keys(outcome.fields)).toEqual(["invoice.taxCode"]);
  });

  it.each(["OrderingClosed", "OpenOrderCapReached", "ConsentRequired", "ConsentOutdated", "AddressInvalid"])("%s is refused with its message and keeps the key", async (code) => {
    place.mockResolvedValue({ ok: false, kind: "refused", code, details: [] });
    const outcome = await run();
    expect(outcome).toMatchObject({ kind: "refused", code });
    expect(outcome.kind === "refused" && outcome.message).not.toMatch(/Chưa xử lý được/);
    expect(storage.data.has(ORDER_KEY_STORAGE_KEY)).toBe(true);
  });

  it("ClientOrderKeyReused drops the key so the next submit gets a fresh one", async () => {
    place.mockResolvedValueOnce({ ok: false, kind: "refused", code: "ClientOrderKeyReused", details: [] }).mockResolvedValueOnce({ ok: true, order });
    await run();
    await run();
    expect(keyOf(1)).not.toBe(keyOf(0));
  });

  it("rate limit carries Retry-After and the retry-later copy", async () => {
    place.mockResolvedValue({ ok: false, kind: "rate-limited", retryAfterSeconds: 60 });
    expect(await run()).toEqual({ kind: "rate-limited", message: expect.stringContaining("Thử lại sau ít phút"), retryAfterSeconds: 60 });
  });
});
