import { describe, expect, it } from "vitest";
import { listingHref, listingQuery, sanitizeListingParams } from "./listing";

describe("sanitizeListingParams", () => {
  it("drops invalid values before the call", () => {
    expect(sanitizeListingParams({ sort: "bogus", price: "x", page: "-1", view: "other" })).toEqual({ q: "", cat: [], price: [], view: null, sort: null, page: 1 });
  });
  it("keeps valid wire values, repeated and deduplicated", () => {
    expect(sanitizeListingParams({ cat: ["balo", "vali", "balo", "Bad Slug", "a--b"], price: ["lt50k", "gte1m", "lt50k", "under50"], view: "sale", sort: "price-desc", page: "3" }))
      .toEqual({ q: "", cat: ["balo", "vali"], price: ["lt50k", "gte1m"], view: "sale", sort: "price-desc", page: 3 });
  });
  it("lowercases slugs and caps the number of categories at 20", () => {
    const many = Array.from({ length: 25 }, (_, i) => `c${i}`);
    expect(sanitizeListingParams({ cat: ["BALO"] }).cat).toEqual(["balo"]);
    expect(sanitizeListingParams({ cat: many }).cat).toHaveLength(20);
  });
  it("takes the first value of single-valued params", () => {
    expect(sanitizeListingParams({ sort: ["newest", "price-asc"], view: ["new", "sale"], page: ["2", "5"] })).toMatchObject({ sort: "newest", view: "new", page: 2 });
  });
  it("maps the mockup's legacy sort values", () => {
    expect(sanitizeListingParams({ sort: "price_asc" }).sort).toBe("price-asc");
  });
  it("trims and caps q at 100 characters", () => {
    expect(sanitizeListingParams({ q: "  balo  " }).q).toBe("balo");
    expect(sanitizeListingParams({ q: "a".repeat(150) }).q).toHaveLength(100);
  });
  it.each(["0", "10001", "1.5", "abc", "1e3", ""])("drops page %s", (page) => {
    expect(sanitizeListingParams({ page }).page).toBe(1);
  });
});

describe("listingQuery / listingHref", () => {
  it("builds the edge query", () => {
    expect(listingQuery(sanitizeListingParams({ cat: ["balo"], page: "1" }))).toEqual({ q: undefined, cat: ["balo"], price: [], view: undefined, sort: undefined, page: undefined, pageSize: 24 });
  });
  it("builds site URLs", () => {
    const params = sanitizeListingParams({ cat: ["balo", "vali"], price: "lt50k", sort: "newest", q: "x" });
    expect(listingHref(params, { page: 4 })).toBe("/san-pham?cat=balo&cat=vali&price=lt50k&sort=newest&q=x&page=4");
    expect(listingHref({})).toBe("/san-pham");
  });
});
