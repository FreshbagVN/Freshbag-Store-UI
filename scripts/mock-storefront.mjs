#!/usr/bin/env node
/*
 * Dependency-free stand-in for the Storefront edge's `/api/web/*` routes, serving the vitest fixtures
 * (src/lib/storefront/__fixtures__/web.ts, loaded through Node's TypeScript type stripping, Node >= 22.18).
 *
 *   node scripts/mock-storefront.mjs            # http://localhost:5299
 *   PORT=5300 MOCK_WEB_CALLER_KEY=<key> node scripts/mock-storefront.mjs
 *
 * Every request must send X-Web-Caller-Key (equal to MOCK_WEB_CALLER_KEY when set) or it gets 401
 * WebCallerUnauthorized, like the real edge. Fixture ids: 123 ok, 124 out of stock, 777 gone (410), 888 unavailable
 * (404), 503 edge outage (HTTP 503), anything else not found. `dieu-khoan-su-dung` is never published. Preview
 * tokens: t (page), h (home section), s (settings). Image IMAGE_GUID is a PNG, BROKEN_IMAGE_GUID answers 500.
 */
import { createServer } from "node:http";

const fixtures = await import(new URL("../src/lib/storefront/__fixtures__/web.ts", import.meta.url).href);
const { IDS, IMAGE_GUID, BROKEN_IMAGE_GUID, PNG_BASE64, CARDS, CATEGORIES, DETAILS, HOME, PAGES, SETTINGS, SITEMAP, catalogPage, fail, ok, page, preview, productCode } = fixtures;

const port = Number(process.env.PORT ?? 5299);
const expectedKey = process.env.MOCK_WEB_CALLER_KEY ?? "";
const SLUGS = new Set();
(function walk(nodes) { for (const n of nodes) { SLUGS.add(n.slug); walk(n.children); } })(CATEGORIES);

function send(res, status, body, headers = {}) {
  const payload = typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body);
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", ...headers });
  res.end(payload);
}

function listProducts(url) {
  const q = url.searchParams.get("q")?.trim().toLowerCase() ?? "";
  const cats = url.searchParams.getAll("cat");
  if (cats.some((c) => !SLUGS.has(c))) return fail("WebCategoryNotFound");
  const page = Number(url.searchParams.get("page") ?? 1);
  const pageSize = Number(url.searchParams.get("pageSize") ?? 24);
  if (!Number.isInteger(page) || page < 1 || page > 10000 || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 48) return fail("ValidationFailed");
  let items = q ? CARDS.filter((c) => c.name.toLowerCase().includes(q)) : CARDS;
  if (url.searchParams.get("view") === "sale") items = items.filter((c) => (c.discountPercent ?? 0) > 0);
  if (url.searchParams.get("view") === "new") items = items.filter((c) => c.isNew);
  const result = catalogPage(page, pageSize, items);
  return ok({ ...result, totalPages: items.length ? result.totalPages : 0 });
}

const server = createServer((req, res) => {
  const url = new URL(req.url ?? "/", `http://localhost:${port}`);
  const key = req.headers["x-web-caller-key"];
  const ip = req.headers["x-client-ip"];
  console.log(`${req.method} ${url.pathname}${url.search} ip=${ip ?? "-"} key=${key ? "yes" : "no"}`);
  if (!url.pathname.startsWith("/api/web/")) return send(res, 404, fail("NotFound"));
  if (!key || (expectedKey && key !== expectedKey)) return send(res, 401, fail("WebCallerUnauthorized"));
  if (req.method !== "GET") return send(res, 405, fail("MethodNotAllowed"));

  const path = url.pathname.slice("/api/web".length);
  let m;
  if (path === "/catalog/products") return send(res, 200, listProducts(url));
  if ((m = /^\/catalog\/products\/(-?\d+)$/.exec(path))) {
    const id = Number(m[1]);
    if (id === IDS.outage) return send(res, 503, fail("UpstreamUnavailable"));
    if (id <= 0) return send(res, 200, fail("ValidationFailed"));
    const code = productCode(id);
    return send(res, 200, code ? fail(code) : ok(DETAILS[id]));
  }
  if (path === "/catalog/categories") return send(res, 200, ok(CATEGORIES));
  if (path === "/sitemap") return send(res, 200, ok(SITEMAP));
  if (path === "/content/pages") return send(res, 200, ok(PAGES));
  if ((m = /^\/content\/pages\/([^/]+)$/.exec(path))) {
    const doc = page(decodeURIComponent(m[1]));
    return send(res, 200, doc ? ok(doc) : fail("WebContentNotFound"));
  }
  if (path === "/content/home") return send(res, 200, ok(HOME));
  if (path === "/content/settings") return send(res, 200, ok(SETTINGS));
  if (path === "/content/preview") {
    const doc = preview(url.searchParams.get("token") ?? "");
    return send(res, 200, doc ? ok(doc) : fail("WebContentPreviewInvalid"), { "Cache-Control": "no-store" });
  }
  if ((m = /^\/content\/images\/([^/]+)$/.exec(path))) {
    if (m[1] === IMAGE_GUID) return send(res, 200, Buffer.from(PNG_BASE64, "base64"), { "Content-Type": "image/png", "Cache-Control": "public, max-age=31536000, immutable" });
    if (m[1] === BROKEN_IMAGE_GUID) return send(res, 500, "boom", { "Content-Type": "text/plain" });
    return send(res, 404, "", { "Content-Type": "text/plain" });
  }
  return send(res, 404, fail("NotFound"));
});

server.listen(port, () => console.log(`mock storefront on http://localhost:${port} (key ${expectedKey ? "checked" : "any non-empty"})`));
