#!/usr/bin/env node
/*
 * HTTP check of the checkout/lookup server actions against `next start` + `scripts/mock-storefront.mjs` (see README).
 * Calls each action like the browser does: POST to its page with the `Next-Action` id from the build's
 * `.next/server/server-reference-manifest.json` and the JSON-encoded argument list; prints each action's result.
 *
 *   node scripts/check-actions.mjs                      # SITE=http://localhost:3100
 *   XREALIP=203.0.113.7 node scripts/check-actions.mjs  # also send x-real-ip (for STOREFRONT_CLIENT_IP_HEADER=x-real-ip)
 */
import { readFileSync } from "node:fs";
const base = process.env.SITE ?? "http://localhost:3100";
const manifestPath = process.argv[2] ?? new URL("../.next/server/server-reference-manifest.json", import.meta.url);
const manifest = JSON.parse(readFileSync(manifestPath, "utf8")).node;
const id = (name) => Object.entries(manifest).find(([, v]) => v.exportedName === name)[0];
const extraHeaders = process.env.XREALIP ? { "x-real-ip": process.env.XREALIP } : {};
async function call(page, name, args) {
  const res = await fetch(base + page, {
    method: "POST",
    headers: { "Next-Action": id(name), "Content-Type": "text/plain;charset=UTF-8", Accept: "text/x-component", Origin: base, ...extraHeaders },
    body: JSON.stringify(args),
  });
  const text = await res.text();
  // Flight payload: line "1:{...}" carries the action's return value.
  const line = text.split("\n").find((l) => /^1:/.test(l));
  return { status: res.status, value: line ? JSON.parse(line.slice(2)) : text.slice(0, 300) };
}
const lines = [{ itemId: 123, modelId: 1, quantity: 1 }];
const consent = { accepted: false, privacyVersion: 1, privacyContentHash: "h", termsVersion: null, termsContentHash: null };
const body = { quoteToken: "qt-ok", name: "Nguyễn Văn A", phone: "0901 234 567", provinceCode: "79", wardCode: "26734", street: "1 Lê Lợi", note: null, consent, invoice: null };
const key = "testkey-" + Date.now();
const out = {};
out.quote = await call("/thanh-toan", "quoteCart", [{ lines, provinceCode: "79", wardCode: "26734" }]);
out.quoteOos = await call("/thanh-toan", "quoteCart", [{ lines: [{ itemId: 124, modelId: 11, quantity: 1 }], provinceCode: "79", wardCode: "26734" }]);
out.quoteUnsupported = await call("/thanh-toan", "quoteCart", [{ lines, provinceCode: "79", wardCode: "99999" }]);
out.placeFresh = await call("/thanh-toan", "placeOrder", [{ ...body, clientOrderKey: key }]);
out.placeReplay = await call("/thanh-toan", "placeOrder", [{ ...body, clientOrderKey: key }]);
out.placeReused = await call("/thanh-toan", "placeOrder", [{ ...body, street: "2 Lê Lợi", clientOrderKey: key }]);
out.placePriceChanged = await call("/thanh-toan", "placeOrder", [{ ...body, quoteToken: "qt-expired", clientOrderKey: key + "-b" }]);
out.placeBadTax = await call("/thanh-toan", "placeOrder", [{ ...body, invoice: { buyerType: "Company", taxCode: "0000000000", buyerName: "Cty A", address: "1 Lê Lợi", email: "a@b.vn" }, clientOrderKey: key + "-c" }]);
out.refreshConsent = await call("/thanh-toan", "refreshConsent", []);
out.lookupFound = await call("/tra-cuu-don", "lookupOrder", ["fb-test0001", "0901.234.567"]);
out.lookupPlaced = await call("/tra-cuu-don", "lookupOrder", [out.placeFresh.value?.order?.code ?? "FB-XXXXXXXX", "0901234567"]);
out.lookupNotFound = await call("/tra-cuu-don", "lookupOrder", ["FB-NOPE0001", "0901234567"]);
out.lookup429 = await call("/tra-cuu-don", "lookupOrder", ["FB-LIMIT429", "0901234567"]);
out.lookupInvalid = await call("/tra-cuu-don", "lookupOrder", ["xx", "123"]);
for (const [k, v] of Object.entries(out)) console.log(k, v.status, JSON.stringify(v.value).slice(0, 260));
