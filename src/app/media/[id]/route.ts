import { headers } from "next/headers";
import { storefrontFetchRaw } from "@/lib/storefront/client";
import { clientIpFrom } from "@/lib/storefront/client-ip";
import { GUID_PATTERN } from "@/lib/storefront/images";

const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

const plain = (status: number, text: string) => new Response(text, { status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });

/**
 * Content image proxy: the edge route needs the caller key, so the browser loads `/media/{guid}` and this handler
 * streams the bytes. An id names immutable bytes, hence the year-long immutable cache. Bad id or upstream 404 → 404;
 * any other failure → 502.
 */
export async function GET(_request: Request, ctx: RouteContext<"/media/[id]">) {
  const { id } = await ctx.params;
  if (!GUID_PATTERN.test(id)) return plain(404, "Not found");

  let upstream: Response;
  try {
    upstream = await storefrontFetchRaw(`/api/web/content/images/${id.toLowerCase()}`, { clientIp: clientIpFrom(await headers()), accept: "image/*" });
  } catch {
    return plain(502, "Bad gateway");
  }
  if (upstream.status === 404) return plain(404, "Not found");
  const type = (upstream.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  if (!upstream.ok || !upstream.body || !IMAGE_TYPES.has(type)) {
    void upstream.body?.cancel().catch(() => undefined);
    return plain(502, "Bad gateway");
  }
  const responseHeaders = new Headers({ "Content-Type": type, "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" });
  const length = upstream.headers.get("content-length");
  if (length && /^\d+$/.test(length)) responseHeaders.set("Content-Length", length);
  return new Response(upstream.body, { status: 200, headers: responseHeaders });
}
