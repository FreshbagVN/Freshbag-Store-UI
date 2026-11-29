import { afterEach, describe, expect, it } from "vitest";
import { clientIpFrom } from "./client-ip";

const h = (values: Record<string, string>) => new Headers(values);
const all = h({ "cf-connecting-ip": "1.1.1.1", "x-real-ip": "2.2.2.2", "x-forwarded-for": " 3.3.3.3 , 10.0.0.1" });

afterEach(() => { delete process.env.STOREFRONT_CLIENT_IP_HEADER; });

describe("clientIpFrom", () => {
  it("reads only the configured trusted header", () => {
    expect(clientIpFrom(all, "cf-connecting-ip")).toBe("1.1.1.1");
    expect(clientIpFrom(all, "x-real-ip")).toBe("2.2.2.2");
    expect(clientIpFrom(all, "X-Real-IP")).toBe("2.2.2.2");
  });
  it("uses the first x-forwarded-for hop", () => {
    expect(clientIpFrom(all, "x-forwarded-for")).toBe("3.3.3.3");
  });
  it("does not fall back to other headers", () => {
    expect(clientIpFrom(h({ "cf-connecting-ip": "1.1.1.1" }), "x-real-ip")).toBeNull();
  });
  it("defaults to STOREFRONT_CLIENT_IP_HEADER and is null when unset", () => {
    expect(clientIpFrom(all)).toBeNull();
    process.env.STOREFRONT_CLIENT_IP_HEADER = "x-real-ip";
    expect(clientIpFrom(all)).toBe("2.2.2.2");
  });
  it("accepts IPv6 and rejects invalid values", () => {
    expect(clientIpFrom(h({ "x-real-ip": "2001:db8::1" }), "x-real-ip")).toBe("2001:db8::1");
    expect(clientIpFrom(h({ "x-real-ip": "not-an-ip" }), "x-real-ip")).toBeNull();
    expect(clientIpFrom(h({ "x-forwarded-for": "unknown, 3.3.3.3" }), "x-forwarded-for")).toBeNull();
  });
});
