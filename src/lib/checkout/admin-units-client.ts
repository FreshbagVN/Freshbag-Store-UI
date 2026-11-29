/*
 * Browser side of the address pickers: reads `/api/admin-units` (the site's own route handler; the browser never
 * calls the edge). Client-safe; `fetchImpl` is injected in tests.
 */
import type { WebAdminUnitDto } from "../storefront/types";
import { checkoutMessage } from "./errors";

export type AdminUnitsOutcome = { ok: true; units: WebAdminUnitDto[] } | { ok: false; message: string };

const isUnit = (u: unknown): u is WebAdminUnitDto =>
  !!u && typeof u === "object" && typeof (u as WebAdminUnitDto).code === "string" && typeof (u as WebAdminUnitDto).name === "string";

/** Provinces (`parent` null) or the wards of a province. Never throws: failures carry the Vietnamese message. */
export async function loadAdminUnits(parent: string | null, fetchImpl: typeof fetch = fetch): Promise<AdminUnitsOutcome> {
  const url = parent ? `/api/admin-units?parent=${encodeURIComponent(parent)}` : "/api/admin-units";
  try {
    const response = await fetchImpl(url, { headers: { Accept: "application/json" } });
    if (response.status === 429) return { ok: false, message: checkoutMessage("RateLimited") };
    if (!response.ok) return { ok: false, message: checkoutMessage("unavailable") };
    const body = (await response.json()) as { units?: unknown };
    if (!Array.isArray(body?.units)) return { ok: false, message: checkoutMessage("unavailable") };
    return { ok: true, units: body.units.filter(isUnit) };
  } catch {
    return { ok: false, message: checkoutMessage("unavailable") };
  }
}
