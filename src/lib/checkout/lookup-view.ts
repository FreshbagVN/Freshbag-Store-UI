/*
 * Lookup page logic (client-safe): inline checks before the call, and the action result → what the page shows.
 * Wrong code and wrong phone are one ambiguous "not found" message.
 */
import type { WebOrderLookupDto } from "../storefront/types";
import { checkoutMessage, fieldErrors } from "./errors";
import type { LookupOrderResult } from "./results";
import { parseLookupRequest } from "./validation";

export type LookupOutcome = { kind: "found"; order: WebOrderLookupDto } | { kind: "error"; message: string; fields: Record<string, string> };

/** Field errors (`code`, `phone`) of the lookup inputs as typed; empty when they can be sent. */
export function lookupFieldErrors(code: string, phone: string): Record<string, string> {
  const parsed = parseLookupRequest(code, phone);
  return parsed.ok ? {} : fieldErrors(parsed.details);
}

export function lookupOutcome(result: LookupOrderResult): LookupOutcome {
  if (result.ok) return { kind: "found", order: result.order };
  if (result.kind === "rate-limited") return { kind: "error", message: checkoutMessage("RateLimited"), fields: {} };
  if (result.kind === "unavailable") return { kind: "error", message: checkoutMessage("unavailable"), fields: {} };
  if (result.code === "ValidationFailed") return { kind: "error", message: checkoutMessage("ValidationFailed"), fields: fieldErrors(result.details) };
  // OrderNotFound and any other refusal: never say whether the code or the phone was wrong.
  return { kind: "error", message: checkoutMessage("OrderNotFound"), fields: {} };
}

/** Runs the lookup action; a thrown call (network, deploy skew) reads as an outage. */
export async function runLookup(lookup: (code: string, phone: string) => Promise<LookupOrderResult>, code: string, phone: string): Promise<LookupOutcome> {
  try {
    return lookupOutcome(await lookup(code, phone));
  } catch {
    return lookupOutcome({ ok: false, kind: "unavailable" });
  }
}
