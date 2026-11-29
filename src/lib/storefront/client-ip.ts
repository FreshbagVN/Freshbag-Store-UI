import { isIP } from "node:net";

type HeaderSource = { get(name: string): string | null };

/**
 * The visitor IP for `X-Client-IP`, read from the single header the hosting platform sets and clients cannot spoof,
 * named by the server-only env `STOREFRONT_CLIENT_IP_HEADER` (`cf-connecting-ip` on Cloudflare, `x-real-ip` on
 * Vercel; for `x-forwarded-for` the first hop is used). Null when unset or not a valid IP: no `X-Client-IP` is sent
 * and the edge uses its `web:server` bucket.
 */
export function clientIpFrom(headers: HeaderSource, headerName: string | undefined = process.env.STOREFRONT_CLIENT_IP_HEADER): string | null {
  const name = headerName?.trim().toLowerCase();
  if (!name) return null;
  let value = headers.get(name);
  if (name === "x-forwarded-for") value = value?.split(",")[0] ?? null;
  const ip = value?.trim();
  return ip && isIP(ip) !== 0 ? ip : null;
}
