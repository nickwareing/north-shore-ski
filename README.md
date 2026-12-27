# North Shore Snow & Cams

A zero-build static dashboard combining **live webcams**, **official snow reports**, and **Open-Meteo mountain weather** (base & summit elevations + freezing level) for Vancouver's 3 North Shore ski resorts on one page:

- **Cypress Mountain** (915 m – 1,440 m, West Vancouver)
- **Grouse Mountain** (866 m – 1,231 m, North Vancouver)
- **Mt Seymour** (935 m – 1,265 m, North Vancouver)

## Deploy to Cloudflare Pages

All three Cloudflare Pages deployment methods work out of the box (no build step required):

### Option 1: Git Integration (recommended — includes edge `/api/snow-reports` function)
1. In Cloudflare Dashboard → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
2. Select the `nickwareing/north-shore-ski` repository (`main` branch).
3. Leave **Build command** blank and set **Build output directory** to `/`.

### Option 2: Wrangler CLI (includes edge `/api/snow-reports` function)
```bash
npx wrangler pages deploy . --project-name north-shore-ski
```

### Option 3: Cloudflare Dashboard Direct Upload (static-only)
1. In Cloudflare Dashboard → **Workers & Pages** → **Create** → **Pages** → **Direct Upload**.
2. Upload the repository directory or zip archive (`index.html` at root).
3. Note: Direct Upload serves static assets only; the app automatically falls back to client-side live report fetching via `r.jina.ai` plus the bundled `data/snow-reports.json` snapshot.

## Run locally

Serve statically over HTTP (so embedded YouTube live streams receive an HTTP `Referer` header — browsers omit `Referer` on `file://`, which triggers YouTube Error 153):

```bash
python3 -m http.server 8765
```

Then visit `http://localhost:8765`.

## How data loads

- **Webcams**: 13 live official camera feeds (CamStreamer/YouTube, Skaping, and Ozolio). Snapshot cameras (such as Mt Seymour's Mystery Peak JPEG still and YouTube live preview frames) stay hidden while live video streams are working and appear automatically only as backups if a YouTube live feed errors, goes offline, or is opened via `file://`. `_headers` sets `Referrer-Policy: strict-origin-when-cross-origin` so YouTube embeds always receive a valid origin referrer.
- **Weather (Open-Meteo)**: Fetched live in the browser via a single batched CORS request to `api.open-meteo.com` querying both summit and base elevations for all 3 mountains (current conditions, freezing level height, next-24h hourly snowfall/temp chart, and 7-day forecast).
- **Snow Reports** (3-tier live fetch):
  1. Same-origin Cloudflare Pages Function (`functions/api/snow-reports.js` → `/api/snow-reports`) with 5-minute edge caching when deployed via Git or Wrangler.
  2. Automatic client-side fallback via `r.jina.ai` when hosted as pure static files.
  3. Instant initial paint & offline fallback from `data/snow-reports.json` / `data/snow-reports.js` (refreshable anytime via `node scripts/update-snow-reports.mjs`).
