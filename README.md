# North Shore Snow & Cams

A zero-build static dashboard combining **live webcams**, **official snow reports**, and **Open-Meteo mountain weather** (base & summit elevations + freezing level) for Vancouver's 3 North Shore ski resorts on one page:

- **Cypress Mountain** (915 m – 1,440 m, West Vancouver) — plus a dedicated **Cypress Nordic** page (`nordic.html`) covering the Hollyburn Ridge cross-country trail network, Nordic webcam, and base/upper elevation weather
- **Grouse Mountain** (866 m – 1,231 m, North Vancouver)
- **Mt Seymour** (935 m – 1,265 m, North Vancouver)
- **Dedicated Multi-Model Weather Page (`weather.html`)** comparing NOAA HRRR/GFS, ECCC GEM HRDPS, ECMWF, and DWD ICON across temperature, freezing level, cumulative precipitation, visibility, wind & gusts, humidity, pressure, and a 3-hour summary table

## Run locally

Serve statically over HTTP (so embedded YouTube live streams receive an HTTP `Referer` header — browsers omit `Referer` on `file://`, which triggers YouTube Error 153):

```bash
python3 -m http.server 8765
```

Then visit `http://localhost:8765`.

## How data loads

- **Webcams**: 12 live alpine feeds on `index.html` (6 Cypress, 4 Grouse, 2 Mt Seymour) plus the Nordic Area webcam on `nordic.html`. Snapshot cameras (such as Mt Seymour's Mystery Peak JPEG still and YouTube live preview frames) stay hidden while live video streams are working and appear automatically only as backups if a YouTube live feed errors, goes offline, or is opened via `file://`. `_headers` sets `Referrer-Policy: strict-origin-when-cross-origin` so YouTube embeds always receive a valid origin referrer.
- **Weather (Open-Meteo)**: Fetched live in the browser via a single batched CORS request to `api.open-meteo.com` querying both summit and base elevations for all 3 mountains (current conditions, freezing level height, next-24h hourly snowfall/temp chart, and 7-day forecast).
- **Snow Reports** (3-tier live fetch):
  1. Same-origin Cloudflare Pages Function (`functions/api/snow-reports.js` → `/api/snow-reports`) with 5-minute edge caching when deployed via Git or Wrangler.
  2. Automatic client-side fallback via `r.jina.ai` when hosted as pure static files.
  3. Instant initial paint & offline fallback from `data/snow-reports.json` / `data/snow-reports.js` (refreshable anytime via `node scripts/update-snow-reports.mjs`).
