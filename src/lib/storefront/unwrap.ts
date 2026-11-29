import "server-only";
import { notFound } from "next/navigation";
import type { StorefrontResult } from "./client";
import { classifyErrorCode, StorefrontUnavailableError } from "./errors";

/**
 * Page-level unwrap: data on success, `notFound()` for any known business code (not found, gone, unavailable,
 * invalid; `proxy.ts` already gave the product codes their 410/404 pages), and an outage for an unknown code.
 */
export function dataOrNotFound<T>(result: StorefrontResult<T>): T {
  if (result.ok) return result.data;
  if (classifyErrorCode(result.code)) notFound();
  throw new StorefrontUnavailableError(`unexpected error code ${result.code}`, { code: result.code });
}
