# Freshbag Store UI

Public Next.js storefront. It reads the catalog and content and places guest COD orders through the Storefront
edge (`/api/web/*` in `freshbag-platform`). The browser talks only to this Next.js server: server components,
server actions (`app/thanh-toan/actions.ts`, `app/tra-cuu-don/actions.ts`) and the `/api/admin-units` route
handler call the edge with the web-caller key. Agent rules: `AGENTS.md`.

## Environment

Copy `.env.example` to `.env.local`. Never commit real values.

| Variable | Side | Purpose |
|---|---|---|
| `STOREFRONT_API_BASE_URL` | server only | Storefront edge base URL (e.g. `http://localhost:5200`) |
| `STOREFRONT_WEB_CALLER_KEY` | server only | `X-Web-Caller-Key` (= the edge's `WebCaller:Keys:Primary`, ≥ 32 chars). Never prefix with `NEXT_PUBLIC_` |
| `STOREFRONT_CLIENT_IP_HEADER` | server only, optional | The one header the host sets with the visitor IP (`cf-connecting-ip`, `x-real-ip`, …). Unset = no `X-Client-IP` is sent |
| `NEXT_PUBLIC_SITE_URL` | public | Canonical site URL (metadata, sitemap) |
| `NEXT_PUBLIC_SITE_ENV`, `NEXT_PUBLIC_ALLOW_INDEXING` | public | Indexing is allowed only when both say production and the site URL is `https://freshbag.com.vn` |

Server values are read at request time, so `next build` needs none of them. A missing or unreachable edge renders
the pages with a "tạm thời gián đoạn" message instead of crashing.

## Scripts

```bash
npm run dev         # next dev
npm run lint        # eslint
npm run typecheck   # next typegen (route types such as PageProps) && tsc --noEmit
npm test            # vitest: src/**/*.test.ts only, so logic lives in .ts modules
npm run build       # next build
```

## Mock edge and HTTP check

`scripts/mock-storefront.mjs` serves the vitest fixtures (`src/lib/storefront/__fixtures__/web.ts`) as a fake edge on
port 5299 (Node ≥ 22.18). It logs one line per request with `ip=` and `key=yes|no`; its header lists the triggers
(out-of-stock item 124, ward 99999/88888, token `qt-expired`, lookup `FB-TEST0001` + `0901234567`, …). The fixtures
never publish `dieu-khoan-su-dung`, so against the mock the checkout shows "Chính sách chưa sẵn sàng" and
placement stays disabled in the UI. That is expected.

```bash
KEY=mock-caller-key-at-least-32-characters-long
MOCK_WEB_CALLER_KEY=$KEY node scripts/mock-storefront.mjs > mock.log &
STOREFRONT_API_BASE_URL=http://localhost:5299 STOREFRONT_WEB_CALLER_KEY=$KEY npm run build
STOREFRONT_API_BASE_URL=http://localhost:5299 STOREFRONT_WEB_CALLER_KEY=$KEY npx next start -p 3100 &

for p in /gio-hang /thanh-toan /dat-hang-thanh-cong /tra-cuu-don "/api/admin-units?parent=79"; do
  curl -s -o /dev/null -w "%{http_code} $p\n" "http://localhost:3100$p"; done
node scripts/check-actions.mjs     # quote, place (fresh, replay, key reuse, PriceChanged), refresh consent, lookup
grep -c "key=no" mock.log          # expect 0
grep -rl "$KEY" .next/static       # expect nothing
```

To check the client IP: start `next start` again with `STOREFRONT_CLIENT_IP_HEADER=x-real-ip`, run
`XREALIP=203.0.113.7 node scripts/check-actions.mjs`, and the mock log shows `ip=203.0.113.7` on the action calls.
Without the variable it shows `ip=-`. `/api/admin-units` never sends an IP, because it is a shared cached read.
