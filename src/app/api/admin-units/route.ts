import type { NextRequest } from "next/server";
import type { AdminUnitsErrorResponse, AdminUnitsResponse } from "@/lib/checkout/results";
import { fetchAdminUnits } from "@/lib/storefront/checkout";
import { isRateLimited } from "@/lib/storefront/errors";

const PARENT_PATTERN = /^[0-9]{2}$/;

function error(status: number, body: AdminUnitsErrorResponse, retryAfter?: number) {
  const headers: Record<string, string> = { "Cache-Control": "no-store" };
  if (retryAfter !== undefined) headers["Retry-After"] = String(retryAfter);
  return Response.json(body, { status, headers });
}

/**
 * Province (`/api/admin-units`) and ward (`/api/admin-units?parent=79`) lists for the checkout address pickers. The
 * edge read is shared and cached for a day (tag `admin-units`) and carries no visitor IP, so the cache is not split.
 * Bad `parent` → 400; rate limit → 429; outage or missing env → 503. Bodies: `{ units }` or `{ error }`.
 */
export async function GET(request: NextRequest) {
  const values = request.nextUrl.searchParams.getAll("parent");
  if (values.length > 1 || (values.length === 1 && !PARENT_PATTERN.test(values[0]))) return error(400, { error: "invalid" });
  const parent = values[0] ?? null;

  try {
    const result = await fetchAdminUnits(parent);
    if (!result.ok) return error(result.code === "ValidationFailed" ? 400 : 503, { error: result.code === "ValidationFailed" ? "invalid" : "unavailable" });
    const body: AdminUnitsResponse = { units: Array.isArray(result.data.units) ? result.data.units : [] };
    return Response.json(body, { headers: { "Cache-Control": "public, max-age=3600" } });
  } catch (e) {
    if (isRateLimited(e)) return error(429, { error: "rate-limited" }, e.retryAfterSeconds);
    return error(503, { error: "unavailable" });
  }
}
