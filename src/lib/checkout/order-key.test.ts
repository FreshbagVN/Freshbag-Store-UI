import { beforeEach, describe, expect, it } from "vitest";
import { clearOrderKey, getOrderKey, ORDER_KEY_STORAGE_KEY, orderFingerprint, stableStringify, type KeyStorage, type PlaceOrderBody } from "./order-key";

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

let storage: ReturnType<typeof memoryStorage>;
beforeEach(() => {
  storage = memoryStorage();
  clearOrderKey(null);
});

describe("fingerprint", () => {
  it("is independent of key order and ignores clientOrderKey", () => {
    const reordered = Object.fromEntries(Object.entries(body).reverse()) as PlaceOrderBody;
    expect(orderFingerprint(reordered)).toBe(orderFingerprint(body));
    expect(orderFingerprint({ ...body, clientOrderKey: "whatever-123" })).toBe(orderFingerprint(body));
    expect(stableStringify({ b: 1, a: { d: 2, c: [3, { f: 1, e: 0 }] } })).toBe('{"a":{"c":[3,{"e":0,"f":1}],"d":2},"b":1}');
  });
});

describe("getOrderKey", () => {
  it("returns the same key for retries of the same body, stored in sessionStorage", () => {
    const fp = orderFingerprint(body);
    const first = getOrderKey(storage, fp);
    expect(first).toMatch(/^[A-Za-z0-9-]{8,64}$/);
    expect(getOrderKey(storage, orderFingerprint({ ...body }))).toBe(first);
    expect(JSON.parse(storage.data.get(ORDER_KEY_STORAGE_KEY)!)).toEqual({ key: first, fingerprint: fp });
  });

  it("rotates the key when the body changes", () => {
    const first = getOrderKey(storage, orderFingerprint(body));
    const second = getOrderKey(storage, orderFingerprint({ ...body, quoteToken: "qt-new" }));
    expect(second).not.toBe(first);
    expect(getOrderKey(storage, orderFingerprint({ ...body, quoteToken: "qt-new" }))).toBe(second);
  });

  it("clearOrderKey forgets it", () => {
    const fp = orderFingerprint(body);
    const first = getOrderKey(storage, fp);
    clearOrderKey(storage);
    expect(storage.data.has(ORDER_KEY_STORAGE_KEY)).toBe(false);
    expect(getOrderKey(storage, fp)).not.toBe(first);
  });

  it("survives a throwing or missing storage with an in-memory key", () => {
    const broken: KeyStorage = { getItem: () => { throw new Error("denied"); }, setItem: () => { throw new Error("denied"); }, removeItem: () => { throw new Error("denied"); } };
    const fp = orderFingerprint(body);
    const first = getOrderKey(broken, fp);
    expect(getOrderKey(broken, fp)).toBe(first);
    expect(getOrderKey(null, fp)).toBe(first);
    expect(() => clearOrderKey(broken)).not.toThrow();
  });

  it("ignores corrupt stored JSON", () => {
    storage.data.set(ORDER_KEY_STORAGE_KEY, "{oops");
    expect(getOrderKey(storage, "fp")).toMatch(/^[A-Za-z0-9-]{8,64}$/);
  });
});
