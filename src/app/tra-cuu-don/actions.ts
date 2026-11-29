"use server";

import { headers } from "next/headers";
import type { LookupOrderResult } from "@/lib/checkout/results";
import { lookupOrderFor } from "@/lib/storefront/checkout";
import { clientIpFrom } from "@/lib/storefront/client-ip";

async function visitorIp(): Promise<string | null> {
  try {
    return clientIpFrom(await headers());
  } catch {
    return null;
  }
}

/**
 * Looks an order up by code (any case/spacing, normalized to `FB-XXXXXXXX`) and the phone it was placed with (any
 * format). Not found and wrong phone are the same `refused` / `OrderNotFound`. Never throws to the client.
 */
export async function lookupOrder(code: string, phone: string): Promise<LookupOrderResult> {
  return lookupOrderFor(code, phone, await visitorIp());
}
