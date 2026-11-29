import { describe, expect, it } from "vitest";
import { buildConsent, consentPin, consentReady } from "./consent";

const privacy = { version: 3, contentHash: "hash-p" };
const terms = { version: 2, contentHash: "hash-t" };

describe("consent", () => {
  it("sends both live pins when accepted", () => {
    expect(buildConsent(true, privacy, terms)).toEqual({ accepted: true, privacyVersion: 3, privacyContentHash: "hash-p", termsVersion: 2, termsContentHash: "hash-t" });
  });
  it("is not accepted when the box is not ticked", () => {
    expect(buildConsent(false, privacy, terms).accepted).toBe(false);
  });
  it.each([
    ["privacy", null, terms],
    ["terms", privacy, null],
    ["both", null, null],
  ])("a missing %s page gives accepted:false even when ticked", (_l, p, t) => {
    const consent = buildConsent(true, p, t);
    expect(consent.accepted).toBe(false);
    expect(consentReady(p, t)).toBe(false);
  });
  it("picks a pin from a page DTO and rejects unusable ones", () => {
    expect(consentPin({ version: 1, contentHash: "h", title: "x" } as never)).toEqual({ version: 1, contentHash: "h" });
    expect(consentPin(null)).toBeNull();
    expect(consentPin({ version: 0, contentHash: "h" })).toBeNull();
    expect(consentPin({ version: 1, contentHash: " " })).toBeNull();
    expect(consentReady(privacy, terms)).toBe(true);
  });
});
