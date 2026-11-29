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
 *
 * Checkout (POST, JSON body; see QUOTE_TOKENS / WARDS / PHONES / LOOKUP in the fixtures):
 * - quote: line 124 (or an out-of-stock model) → that line OutOfStock and no token; unknown item/model → NotSold;
 *   ward 99999 → ShippingAddressUnsupported, 88888 → ShippingUnavailable, 50300 → HTTP 503, a ward not in the
 *   province → AddressInvalid; otherwise token `qt-ok`.
 * - orders: token `qt-expired` (or any unknown token) → PriceChanged, `qt-oos` → OutOfStock (details itemId 123 /
 *   modelId 1); phone 0900000003 → OpenOrderCapReached, 0900000004 → OrderingClosed, 0900000005 → ConsentOutdated;
 *   invoice tax code 0000000000 → ValidationFailed (`Invoice.TaxCode`). Consent is not checked (the fixtures never
 *   publish dieu-khoan-su-dung). The same clientOrderKey + same body replays the same order; a different body →
 *   ClientOrderKeyReused (in memory).
 * - lookup: FB-TEST0001 + 0901234567 (any format) → found with a timeline; FB-LIMIT429 → HTTP 429 RateLimited
 *   (Retry-After 60); a code placed on this mock + its phone → found; anything else → OrderNotFound.
 * - GET admin-units[?parent=79|01]: two provinces with a few wards each (the trigger wards are under 79).
 */
import { createServer } from "node:http";

const fixtures = await import(new URL("../src/lib/storefront/__fixtures__/web.ts", import.meta.url).href);
const { IDS, IMAGE_GUID, BROKEN_IMAGE_GUID, PNG_BASE64, CARDS, CATEGORIES, DETAILS, HOME, PAGES, SETTINGS, SITEMAP, catalogPage, fail, ok, page, preview, productCode } = fixtures;
const { WARDS, LOOKUP, LOOKUP_ORDER, adminUnits, canonicalJson, lookupOf, phoneDigits, placeRefusal, placedOrder, quoteCart } = fixtures;

/** clientOrderKey → { fingerprint, order }; order code → { phone, order }. */
const placements = new Map();
const orders = new Map();
let orderSeq = 0;

const MAX_BODY = 64 * 1024;
function readJson(req) {
  return new Promise((resolve) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size <= MAX_BODY) chunks.push(chunk);
    });
    req.on("end", () => {
      if (size > MAX_BODY) return resolve({ tooLarge: true });
      try {
        resolve({ body: JSON.parse(Buffer.concat(chunks).toString("utf8") || "null") });
      } catch {
        resolve({ body: undefined });
      }
    });
    req.on("error", () => resolve({ body: undefined }));
  });
}

function placeOrder(body) {
  const refusal = placeRefusal(body);
  if (refusal) return refusal;
  const { clientOrderKey, ...rest } = body;
  const fingerprint = canonicalJson(rest);
  const prior = placements.get(clientOrderKey);
  if (prior) return prior.fingerprint === fingerprint ? ok(prior.order) : fail("ClientOrderKeyReused");
  orderSeq += 1;
  const order = placedOrder(`FB-WEB${String(orderSeq).padStart(5, "0")}`);
  placements.set(clientOrderKey, { fingerprint, order });
  orders.set(order.code, { phone: phoneDigits(body.phone), order });
  return ok(order);
}

function lookupOrder(code, body) {
  const phone = phoneDigits(body?.phone);
  if (code === LOOKUP.code && phone === phoneDigits(LOOKUP.phone)) return ok(LOOKUP_ORDER);
  const placed = orders.get(code);
  if (placed && placed.phone === phone) return ok(lookupOf(placed.order));
  return fail("OrderNotFound");
}

async function handlePost(req, res, path) {
  const { body, tooLarge } = await readJson(req);
  if (tooLarge) return send(res, 413, fail("PayloadTooLarge"));
  if (body === undefined) return send(res, 200, fail("ValidationFailed"));
  let m;
  if (path === "/checkout/quote") {
    if (body?.wardCode === WARDS.outage) return send(res, 503, fail("UpstreamUnavailable"));
    return send(res, 200, quoteCart(body));
  }
  if (path === "/orders") return send(res, 200, placeOrder(body ?? {}));
  if ((m = /^\/orders\/([^/]+)\/lookup$/.exec(path))) {
    const code = decodeURIComponent(m[1]);
    if (code === LOOKUP.rateLimited) return send(res, 429, fail("RateLimited"), { "Retry-After": "60" });
    return send(res, 200, lookupOrder(code, body));
  }
  return send(res, 404, fail("NotFound"));
}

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
  const path = url.pathname.slice("/api/web".length);
  if (req.method === "POST") return void handlePost(req, res, path);
  if (req.method !== "GET") return send(res, 405, fail("MethodNotAllowed"));

  let m;
  if (path === "/admin-units") {
    const parents = url.searchParams.getAll("parent");
    if (parents.length > 1 || (parents.length === 1 && !/^[0-9]{2}$/.test(parents[0]))) return send(res, 200, fail("ValidationFailed"));
    return send(res, 200, ok(adminUnits(parents[0] ?? null)));
  }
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
