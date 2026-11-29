import { describe, expect, it, vi } from "vitest";
import type { WebOrderLookupDto } from "../storefront/types";
import { loadAdminUnits } from "./admin-units-client";
import { checkoutMessage } from "./errors";
import { lookupFieldErrors, lookupOutcome, runLookup } from "./lookup-view";

const order = { code: "FB-TEST0001", status: "InDelivery", statusLabel: "Đang giao" } as WebOrderLookupDto;

describe("lookup", () => {
  it("checks the code and phone before any call", () => {
    expect(lookupFieldErrors(" fb-test0001 ", "0901 234 567")).toEqual({});
    expect(Object.keys(lookupFieldErrors("FB-1", "123"))).toEqual(["code", "phone"]);
  });

  it("maps found, not found, validation, rate limit and outage", () => {
    expect(lookupOutcome({ ok: true, order })).toEqual({ kind: "found", order });
    expect(lookupOutcome({ ok: false, kind: "refused", code: "OrderNotFound", details: [] })).toEqual({ kind: "error", message: checkoutMessage("OrderNotFound"), fields: {} });
    const invalid = lookupOutcome({ ok: false, kind: "refused", code: "ValidationFailed", details: [{ messageParams: { field: "Phone" } }] });
    expect(invalid.kind === "error" && invalid.fields).toEqual({ phone: expect.any(String) });
    expect(lookupOutcome({ ok: false, kind: "rate-limited", retryAfterSeconds: 30 })).toMatchObject({ message: checkoutMessage("RateLimited") });
    expect(lookupOutcome({ ok: false, kind: "unavailable" })).toMatchObject({ message: checkoutMessage("unavailable") });
  });

  it("reads a thrown action call as an outage", async () => {
    await expect(runLookup(() => Promise.reject(new TypeError("Failed to fetch")), "FB-TEST0001", "0901234567")).resolves.toMatchObject({ message: checkoutMessage("unavailable") });
  });
});

describe("loadAdminUnits", () => {
  const json = (status: number, body: unknown) => vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;

  it("reads provinces and wards from the site's route", async () => {
    const fetchImpl = json(200, { units: [{ code: "79", name: "HCM" }, { bad: true }] });
    await expect(loadAdminUnits(null, fetchImpl)).resolves.toEqual({ ok: true, units: [{ code: "79", name: "HCM" }] });
    await loadAdminUnits("79", fetchImpl);
    expect((fetchImpl as unknown as ReturnType<typeof vi.fn>).mock.calls[1][0]).toBe("/api/admin-units?parent=79");
  });

  it("maps 429, other errors and network failures to messages", async () => {
    await expect(loadAdminUnits(null, json(429, { error: "rate-limited" }))).resolves.toEqual({ ok: false, message: checkoutMessage("RateLimited") });
    await expect(loadAdminUnits(null, json(503, { error: "unavailable" }))).resolves.toEqual({ ok: false, message: checkoutMessage("unavailable") });
    await expect(loadAdminUnits(null, json(200, { nope: 1 }))).resolves.toEqual({ ok: false, message: checkoutMessage("unavailable") });
    await expect(loadAdminUnits(null, vi.fn().mockRejectedValue(new TypeError("x")) as unknown as typeof fetch)).resolves.toEqual({ ok: false, message: checkoutMessage("unavailable") });
  });
});
