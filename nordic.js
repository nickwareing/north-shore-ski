/* Cypress Nordic — Static Client App
 * Live Nordic webcam + ReportPal trail status (all 35 XC trails) + Open-Meteo Hollyburn weather.
 */

(() => {
  "use strict";

  const IS_FILE_PROTOCOL = location.protocol === "file:";

  const NORDIC = {
    id: "cypress-nordic",
    name: "Cypress Nordic",
    area: "Hollyburn Ridge · West Vancouver",
    lat: 49.3726,
    lon: -123.1839,
    baseElevM: 900,
    upperElevM: 1150,
    reportUrl: "https://www.cypressmountain.com/nordic-mountain-report",
    camsUrl: "https://www.cypressmountain.com/webcams",
    liveApiUrl:
      "https://www.cypressmountain.com/api/reportpal?resortName=cy&useReportPal=true",
    cams: [
      {
        id: "cy-nordic",
        name: "Nordic Area Camera",
        desc: "Hollyburn cross-country stadium & base area",
        type: "youtube",
        youtubeId: "VO_KHtz7Ths",
        url: "https://www.youtube.com/embed/VO_KHtz7Ths?autoplay=1&mute=1&rel=0&playsinline=1",
        externalUrl: "https://www.youtube.com/watch?v=VO_KHtz7Ths",
      },
      {
        id: "cy-base-stake",
        name: "Base Snow Stake (915 m)",
        desc: "Nearby 915 m elevation snow depth ruler",
        type: "youtube",
        youtubeId: "Vk7lEg9VW9U",
        url: "https://www.youtube.com/embed/Vk7lEg9VW9U?autoplay=1&mute=1&rel=0&playsinline=1",
        externalUrl: "https://www.youtube.com/watch?v=Vk7lEg9VW9U",
      },
    ],
  };

  const state = {
    unit: "metric",
    trailFilter: "all", // 'all' | 'open' | 'trackset' | 'groomed'
    nordic: null,
    reportMode: "loading",
    reportFetchedAt: null,
    weather: null,
    weatherMode: "loading",
    weatherFetchedAt: null,
    activeCams: ["cy-nordic", "cy-base-stake"],
    failedCams: new Map(),
    imageCacheBust: Date.now(),
  };

  const WMO = {
    0: ["Clear sky", "☀️"],
    1: ["Mainly clear", "🌤️"],
    2: ["Partly cloudy", "⛅"],
    3: ["Overcast", "☁️"],
    45: ["Fog / low cloud", "🌫️"],
    48: ["Freezing fog", "🌫️"],
    51: ["Light drizzle", "🌦️"],
    53: ["Drizzle", "🌦️"],
    55: ["Heavy drizzle", "🌧️"],
    56: ["Freezing drizzle", "🌨️"],
    57: ["Heavy freezing drizzle", "🌨️"],
    61: ["Light rain", "🌧️"],
    63: ["Rain", "🌧️"],
    65: ["Heavy rain", "🌧️"],
    66: ["Freezing rain", "🌨️"],
    67: ["Heavy freezing rain", "🌨️"],
    71: ["Light snow", "🌨️"],
    73: ["Snowfall", "❄️"],
    75: ["Heavy snow", "❄️"],
    77: ["Snow grains", "🌨️"],
    80: ["Rain showers", "🌦️"],
    81: ["Moderate showers", "🌧️"],
    82: ["Heavy showers", "🌧️"],
    85: ["Snow showers", "🌨️"],
    86: ["Heavy snow showers", "❄️"],
    95: ["Thunderstorm", "⛈️"],
    96: ["Storm & hail", "⛈️"],
    99: ["Severe storm", "⛈️"],
  };

  function wmoInfo(code) {
    return WMO[code] || ["Variable", "🏔️"];
  }

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function toNum(v) {
    if (v === null || v === undefined || v === "") return null;
    const m = String(v).match(/-?\d+(?:\.\d+)?/);
    return m ? Number(m[0]) : null;
  }

  function fmtSnow(cm, decimals = 0) {
    if (cm === null || cm === undefined || Number.isNaN(cm)) return "—";
    if (state.unit === "imperial") {
      const inches = cm / 2.54;
      const val =
        inches < 10 && decimals === 0 ? inches.toFixed(1) : inches.toFixed(decimals);
      return `${val} in`;
    }
    return `${Number(cm).toFixed(decimals)} cm`;
  }

  function fmtTemp(c) {
    if (c === null || c === undefined || Number.isNaN(c)) return "—";
    if (state.unit === "imperial") return `${Math.round((c * 9) / 5 + 32)}°F`;
    return `${Math.round(c * 10) / 10}°C`;
  }

  function fmtTempShort(c) {
    if (c === null || c === undefined || Number.isNaN(c)) return "—";
    if (state.unit === "imperial") return `${Math.round((c * 9) / 5 + 32)}°`;
    return `${Math.round(c)}°`;
  }

  function fmtElev(m) {
    if (m === null || m === undefined || Number.isNaN(m)) return "—";
    if (state.unit === "imperial") {
      return `${Math.round(m * 3.28084).toLocaleString()} ft`;
    }
    return `${Math.round(m).toLocaleString()} m`;
  }

  function fmtWind(kmh) {
    if (kmh === null || kmh === undefined || Number.isNaN(kmh)) return "—";
    if (state.unit === "imperial") return `${Math.round(kmh * 0.621371)} mph`;
    return `${Math.round(kmh)} km/h`;
  }

  function fmtVis(meters) {
    if (meters === null || meters === undefined || Number.isNaN(meters)) return "—";
    if (state.unit === "imperial") {
      const miles = meters / 1609.344;
      if (miles < 0.25) return `${Math.round(meters * 3.28084)} ft`;
      return miles < 10 ? `${miles.toFixed(1)} mi` : `${Math.round(miles)} mi`;
    }
    if (meters < 1000) return `${Math.round(meters)} m`;
    const km = meters / 1000;
    return km < 10 ? `${km.toFixed(1)} km` : `${Math.round(km)} km`;
  }

  function visCategory(meters) {
    if (meters === null || meters === undefined || Number.isNaN(meters)) return "";
    if (meters < 1000) return "Whiteout / fog";
    if (meters < 4000) return "Limited";
    if (meters < 10000) return "Moderate";
    return "Clear";
  }

  function skySummary(visM, cloudTotal, cloudLow) {
    if ((visM != null && visM < 1500) || (cloudLow != null && cloudLow >= 75)) {
      return { label: "Low cloud / fog risk", cls: "sky-fog" };
    }
    if (cloudLow != null && cloudLow >= 35) {
      return { label: "Patchy low cloud", cls: "sky-patchy" };
    }
    if (cloudTotal != null && cloudTotal >= 70) {
      return { label: "High / mid overcast", cls: "sky-high" };
    }
    if (cloudTotal != null && cloudTotal >= 30) {
      return { label: "Partly cloudy", cls: "sky-patchy" };
    }
    return { label: "Clear skies", cls: "sky-clear" };
  }

  function windDirLabel(deg) {
    if (deg === null || deg === undefined || Number.isNaN(deg)) return "";
    const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
    return dirs[Math.round((deg % 360) / 45) % 8];
  }

  function formatLocalClock(iso) {
    if (!iso) return "";
    try {
      return new Intl.DateTimeFormat("en-CA", {
        timeZone: "America/Vancouver",
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      }).format(new Date(iso));
    } catch {
      return iso;
    }
  }

  function htmlToCleanText(html) {
    return String(html || "")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(?:p|div|li|h[1-6])>/gi, "\n\n")
      .replace(/<[^>]+>/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&nbsp;/g, " ")
      .replace(/&#0?39;|&rsquo;/g, "'")
      .replace(/&lsquo;/g, "'")
      .replace(/&ldquo;|&rdquo;|&quot;/g, '"')
      .replace(/&ndash;/g, "–")
      .replace(/&mdash;/g, "—")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .split("\n")
      .map((line) => line.replace(/[ \t]+/g, " ").trim())
      .join("\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }

  function statusBadgeClass(status) {
    if (!status) return "badge-neutral";
    if (/open/i.test(status)) return "badge-open";
    if (/closed/i.test(status)) return "badge-closed";
    if (/standby|hold|limited/i.test(status)) return "badge-standby";
    return "badge-neutral";
  }

  /* ============ OPEN-METEO HOLLYBURN NORDIC WEATHER ============ */
  async function fetchOpenMeteo() {
    const params = new URLSearchParams({
      latitude: `${NORDIC.lat},${NORDIC.lat}`,
      longitude: `${NORDIC.lon},${NORDIC.lon}`,
      elevation: `${NORDIC.baseElevM},${NORDIC.upperElevM}`,
      current: [
        "temperature_2m",
        "apparent_temperature",
        "precipitation",
        "rain",
        "snowfall",
        "weather_code",
        "cloud_cover",
        "visibility",
        "wind_speed_10m",
        "wind_gusts_10m",
        "wind_direction_10m",
      ].join(","),
      hourly: [
        "temperature_2m",
        "snowfall",
        "rain",
        "precipitation_probability",
        "freezing_level_height",
        "visibility",
        "cloud_cover",
        "cloud_cover_low",
        "cloud_cover_mid",
        "cloud_cover_high",
        "weather_code",
        "wind_speed_10m",
      ].join(","),
      daily: [
        "weather_code",
        "temperature_2m_max",
        "temperature_2m_min",
        "snowfall_sum",
        "precipitation_sum",
        "wind_speed_10m_max",
        "sunshine_duration",
      ].join(","),
      timezone: "America/Vancouver",
      forecast_days: "7",
    });

    const res = await fetch(
      `https://api.open-meteo.com/v1/forecast?${params.toString()}`,
      { signal: AbortSignal.timeout(12000) }
    );
    if (!res.ok) throw new Error(`Open-Meteo HTTP ${res.status}`);
    const payload = await res.json();
    const list = Array.isArray(payload) ? payload : [payload];
    const [base, upper] = list;
    if (!base || !upper) throw new Error("Incomplete Open-Meteo response");

    const curTime = base.current?.time || "";
    const curHourPrefix = curTime.slice(0, 13);
    const times = base.hourly?.time || [];
    let startIdx = times.findIndex((t) => t.startsWith(curHourPrefix));
    if (startIdx < 0) startIdx = 0;

    const next24 = [];
    for (let i = startIdx; i < Math.min(startIdx + 24, times.length); i++) {
      next24.push({
        time: times[i],
        hour: times[i].slice(11, 13),
        tempC: base.hourly.temperature_2m?.[i] ?? null,
        snowCm: base.hourly.snowfall?.[i] ?? 0,
        rainMm: base.hourly.rain?.[i] ?? 0,
        freezingM: base.hourly.freezing_level_height?.[i] ?? null,
        visM: base.hourly.visibility?.[i] ?? null,
        cloudTotal: base.hourly.cloud_cover?.[i] ?? null,
        cloudLow: base.hourly.cloud_cover_low?.[i] ?? null,
        cloudMid: base.hourly.cloud_cover_mid?.[i] ?? null,
        cloudHigh: base.hourly.cloud_cover_high?.[i] ?? null,
      });
    }

    const fzVals = next24.map((h) => h.freezingM).filter((v) => v != null);
    const visVals = next24.map((h) => h.visM).filter((v) => v != null);

    state.weather = {
      current: {
        time: curTime,
        baseTempC: base.current?.temperature_2m,
        baseFeelsC: base.current?.apparent_temperature,
        upperTempC: upper.current?.temperature_2m,
        weatherCode: base.current?.weather_code,
        cloudCover: base.current?.cloud_cover,
        cloudLow: next24[0]?.cloudLow ?? null,
        cloudMid: next24[0]?.cloudMid ?? null,
        cloudHigh: next24[0]?.cloudHigh ?? null,
        visM: base.current?.visibility ?? next24[0]?.visM ?? null,
        windSpeedKmh: base.current?.wind_speed_10m,
        windGustsKmh: base.current?.wind_gusts_10m,
        windDirDeg: base.current?.wind_direction_10m,
        freezingM: next24[0]?.freezingM ?? null,
      },
      next24,
      snow24hForecastCm: next24.reduce((s, h) => s + (h.snowCm || 0), 0),
      fzMinM: fzVals.length ? Math.min(...fzVals) : null,
      fzMaxM: fzVals.length ? Math.max(...fzVals) : null,
      visMinM: visVals.length ? Math.min(...visVals) : null,
      visMaxM: visVals.length ? Math.max(...visVals) : null,
      daily: (base.daily?.time || []).map((date, i) => {
        const skiIdxs = [];
        for (let j = 0; j < times.length; j++) {
          if (!times[j].startsWith(date)) continue;
          const hr = Number(times[j].slice(11, 13));
          if (hr >= 9 && hr <= 16) skiIdxs.push(j);
        }
        const avg = (arr) =>
          arr.length ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : null;
        const dayVis = skiIdxs
          .map((j) => base.hourly.visibility?.[j])
          .filter((v) => v != null);
        return {
          date,
          weatherCode: base.daily.weather_code?.[i],
          tempMaxC: base.daily.temperature_2m_max?.[i],
          tempMinC: base.daily.temperature_2m_min?.[i],
          snowSumCm: base.daily.snowfall_sum?.[i] ?? 0,
          sunshineHours:
            base.daily.sunshine_duration?.[i] != null
              ? Math.round((base.daily.sunshine_duration[i] / 3600) * 10) / 10
              : null,
          skiCloudPct: avg(
            skiIdxs.map((j) => base.hourly.cloud_cover?.[j]).filter((v) => v != null)
          ),
          skiLowCloudPct: avg(
            skiIdxs.map((j) => base.hourly.cloud_cover_low?.[j]).filter((v) => v != null)
          ),
          skiMinVisM: dayVis.length ? Math.min(...dayVis) : null,
        };
      }),
    };
    state.weatherMode = "live";
    state.weatherFetchedAt = new Date().toISOString();
  }

  /* ============ NORDIC DATA: SNAPSHOT + EDGE + r.jina.ai FALLBACK ============ */
  async function loadInitialSnapshot() {
    if (window.__INITIAL_SNOW_REPORTS__?.nordic) {
      state.nordic = structuredClone(window.__INITIAL_SNOW_REPORTS__.nordic);
      state.reportFetchedAt = window.__INITIAL_SNOW_REPORTS__.fetchedAt || null;
      state.reportMode = "snapshot";
    }
    if (!IS_FILE_PROTOCOL) {
      try {
        const res = await fetch(`./data/snow-reports.json?t=${Date.now()}`, {
          signal: AbortSignal.timeout(4000),
        });
        if (res.ok) {
          const json = await res.json();
          if (json?.nordic) {
            state.nordic = json.nordic;
            state.reportFetchedAt = json.fetchedAt || state.reportFetchedAt;
            state.reportMode = "snapshot";
          }
        }
      } catch {}
    }
  }

  function extractNordicFromReportPal(data) {
    const locs = data.currentConditions?.resortLocations?.location || [];
    const nordicLoc = locs.find((l) => /nordic/i.test(l.name)) || {};
    const baseLoc = locs.find((l) => /base/i.test(l.name)) || {};

    const areas = (data.facilities?.areas?.area || [])
      .filter((a) => /nordic/i.test(a.name || ""))
      .map((a) => {
        const trails = (a.trails?.trail || []).map((t) => {
          const feats = Array.isArray(t.featureIcons) ? t.featureIcons : [];
          return {
            name: t.name,
            status: t.status || "Closed",
            difficulty: t.difficulty || "Novice",
            groomed: Boolean(t.groomed) || feats.includes("groomed"),
            trackset: feats.includes("trackset"),
            comment: t.comment ? htmlToCleanText(t.comment) : null,
          };
        });
        return {
          name: a.name,
          openCount: trails.filter((t) => /^open$/i.test(t.status)).length,
          totalCount: trails.length,
          trails,
        };
      });

    const allTrails = areas.flatMap((a) => a.trails);
    const trailsOpen = allTrails.filter((t) => /^open$/i.test(t.status)).length;
    const trailsGroomed = allTrails.filter((t) => t.groomed).length;
    const trailsTrackset = allTrails.filter((t) => t.trackset).length;

    const names = [
      "Nordic Area Update",
      "Cross Country Skiing",
      "Snowshoeing",
      "Tubing and Sliding",
    ];
    const sections = [];
    for (const target of names) {
      const item = (data.comments?.comment || []).find(
        (c) => String(c.name || "").toLowerCase() === target.toLowerCase()
      );
      if (!item?.text) continue;
      const body = htmlToCleanText(item.text)
        .replace(/[_-]{5,}/g, "")
        .split("\n")
        .map((line) => line.trim())
        .join("\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
      if (!body) continue;
      const prefix =
        target === "Nordic Area Update"
          ? item.title
            ? `${item.title}\n`
            : ""
          : `${item.title || target}\n`;
      sections.push(`${prefix}${body}`);
    }

    return {
      id: "cypress-nordic",
      name: "Cypress Nordic",
      status: trailsOpen > 0 ? "Open" : "Closed",
      alpineStatus: data.operations?.resortStatus || null,
      reportedAt: data.updated ? formatLocalClock(data.updated) : null,
      reportedIso: data.updated || null,
      sourceUrl: NORDIC.reportUrl,
      surface: baseLoc?.primarySurface || null,
      baseDepthCm: toNum(nordicLoc?.base?.centimeters),
      baseSnowfallCm: {
        overnight: toNum(baseLoc?.snowOverNight?.centimeters),
        hours12: toNum(baseLoc?.snow12Hours?.centimeters),
        hours24: toNum(baseLoc?.snow24Hours?.centimeters),
        hours48: toNum(baseLoc?.snow48Hours?.centimeters),
        days7: toNum(baseLoc?.snow7Days?.centimeters),
        season: toNum(baseLoc?.snowSeasonTotal?.centimeters),
      },
      trailsOpen,
      trailsTotal: allTrails.length,
      trailsGroomed,
      trailsTrackset,
      areas,
      announcement: sections.length ? sections.join("\n\n") : null,
      _live: true,
    };
  }

  async function refreshNordicLive(forceFresh = false) {
    // 1. Prefer Cloudflare Pages Function (/api/snow-reports)
    if (!IS_FILE_PROTOCOL) {
      try {
        const res = await fetch(`./api/snow-reports${forceFresh ? "?fresh=1" : ""}`, {
          headers: { Accept: "application/json" },
          signal: AbortSignal.timeout(10000),
        });
        const ct = res.headers.get("content-type") || "";
        if (res.ok && ct.includes("application/json")) {
          const data = await res.json();
          if (data?.nordic) {
            state.nordic = { ...data.nordic, _live: true };
            state.reportMode = "live";
            state.reportFetchedAt = data.fetchedAt || new Date().toISOString();
            return;
          }
        }
      } catch {}
    }

    // 2. Fallback: direct CORS fetch via r.jina.ai
    try {
      const res = await fetch(`https://r.jina.ai/${NORDIC.liveApiUrl}`, {
        headers: { Accept: "text/plain" },
        signal: AbortSignal.timeout(14000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      const idx = text.indexOf('{"name":');
      if (idx < 0) throw new Error("JSON missing");
      const data = JSON.parse(text.slice(idx).trim().replace(/[\x00-\x1f]/g, " "));
      state.nordic = extractNordicFromReportPal(data);
      state.reportMode = "live";
      state.reportFetchedAt = new Date().toISOString();
    } catch {
      if (!state.nordic) state.reportMode = "error";
    }
  }

  /* ============ WEBCAMS WITH AUTO BACKUP FAILOVER ============ */
  function buildYoutubeEmbedUrl(cam) {
    if (IS_FILE_PROTOCOL) return cam.url;
    const sep = cam.url.includes("?") ? "&" : "?";
    return `${cam.url}${sep}enablejsapi=1&origin=${encodeURIComponent(location.origin)}`;
  }

  function buildCamCardHtml(cam) {
    const extHref = cam.externalUrl || cam.url;
    const failureReason = state.failedCams.get(cam.id);
    const useBackup = IS_FILE_PROTOCOL || Boolean(failureReason);

    let media;
    let extraActions = "";

    if (useBackup && cam.youtubeId) {
      const liveThumb = `https://i.ytimg.com/vi/${cam.youtubeId}/maxresdefault_live.jpg?t=${state.imageCacheBust}`;
      const fallbackThumb = `https://i.ytimg.com/vi/${cam.youtubeId}/hqdefault_live.jpg`;
      const hint = IS_FILE_PROTOCOL
        ? "YouTube blocks embeds on file:// — serve over HTTP for inline video"
        : `YouTube stream unavailable (${failureReason || "playback error"}) — showing backup snapshot`;
      media = `
        <a class="cam-fallback-link" href="${esc(extHref)}" target="_blank" rel="noopener">
          <img src="${esc(liveThumb)}" alt="${esc(cam.name)} backup preview" data-live-img="https://i.ytimg.com/vi/${cam.youtubeId}/maxresdefault_live.jpg" onerror="this.onerror=null;this.src='${fallbackThumb}'" />
          <div class="cam-fallback-overlay">
            <span class="cam-play-pill">▶ Watch Live on YouTube ↗</span>
            <span class="cam-fallback-hint">${esc(hint)}</span>
          </div>
        </a>
      `;
      if (!IS_FILE_PROTOCOL) {
        extraActions = `<button type="button" class="cam-mini-btn" data-retry-cam="${esc(cam.id)}">Retry Live</button>`;
      }
    } else {
      media = `<iframe src="${esc(buildYoutubeEmbedUrl(cam))}" title="${esc(cam.name)}" data-yt-cam="${esc(cam.id)}" allowfullscreen allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen" referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
    }

    return `
      <div class="cam-card" data-cam-id="${esc(cam.id)}">
        <div class="cam-frame">${media}</div>
        <div class="cam-caption">
          <div>
            <div class="cam-name">${esc(cam.name)}</div>
            <div class="cam-desc">${esc(cam.desc)}</div>
          </div>
          <div class="cam-actions">
            ${extraActions}
            <a class="cam-mini-btn" href="${esc(extHref)}" target="_blank" rel="noopener">Open ↗</a>
          </div>
        </div>
      </div>
    `;
  }

  function wireYoutubeIframes(container) {
    if (IS_FILE_PROTOCOL || !container) return;
    container.querySelectorAll("iframe[data-yt-cam]").forEach((iframe) => {
      const camId = iframe.dataset.ytCam;
      if (!camId || iframe.dataset.ytWired) return;
      iframe.dataset.ytWired = "1";
      const sendHandshake = () => {
        try {
          iframe.contentWindow?.postMessage(
            JSON.stringify({ event: "listening", id: camId }),
            "*"
          );
        } catch {}
      };
      iframe.addEventListener("load", () => {
        sendHandshake();
        setTimeout(sendHandshake, 800);
      });
    });
  }

  function renderWebcams() {
    const toolbar = document.getElementById("cam-toolbar-nordic");
    const grid = document.getElementById("cams-grid-nordic");

    toolbar.innerHTML = NORDIC.cams
      .map((c) => {
        const active = state.activeCams.includes(c.id);
        return `<button type="button" class="chip ${active ? "active" : ""}" data-cam="${c.id}">${esc(c.name)}</button>`;
      })
      .join("");

    const visible = NORDIC.cams.filter((c) => state.activeCams.includes(c.id));
    grid.className = `cams-grid ${visible.length === 1 ? "single" : ""}`;
    grid.innerHTML = visible.map((c) => buildCamCardHtml(c)).join("");
    wireYoutubeIframes(grid);
  }

  window.addEventListener("message", (event) => {
    if (IS_FILE_PROTOCOL || !String(event.origin || "").includes("youtube.com")) return;
    let payload;
    try {
      payload = typeof event.data === "string" ? JSON.parse(event.data) : event.data;
    } catch {
      return;
    }
    if (!payload) return;
    const isError =
      payload.event === "onError" ||
      (payload.event === "infoDelivery" && payload.info?.videoData?.errorCode);
    if (!isError) return;
    const code =
      payload.event === "onError" ? payload.info : payload.info?.videoData?.errorCode;
    const iframe = [...document.querySelectorAll("iframe[data-yt-cam]")].find(
      (f) => f.contentWindow === event.source
    );
    const camId = iframe?.dataset?.ytCam;
    if (!camId || state.failedCams.has(camId)) return;
    state.failedCams.set(camId, `YouTube error ${code}`);
    const cam = NORDIC.cams.find((c) => c.id === camId);
    const card = document.querySelector(`.cam-card[data-cam-id="${camId}"]`);
    if (cam && card) {
      const w = document.createElement("div");
      w.innerHTML = buildCamCardHtml(cam).trim();
      card.replaceWith(w.firstElementChild);
    }
  });

  /* ============ SVG CHART & FREEZING LEVEL ============ */
  function freezingAssessment(freezingM) {
    if (freezingM === null || freezingM === undefined) {
      return { label: "Loading…", cls: "fz-snow" };
    }
    const snowLineM = freezingM - 200;
    if (snowLineM <= NORDIC.baseElevM) {
      return { label: "Snow to base ❄️", cls: "fz-snow" };
    }
    if (snowLineM <= NORDIC.upperElevM) {
      return { label: "Snow upper trails", cls: "fz-mix" };
    }
    return { label: "Above trails", cls: "fz-rain" };
  }

  function buildHourlyChartSvg(weather) {
    const hours = weather?.next24 || [];
    if (!hours.length) return `<div class="loading-note">Hourly forecast unavailable</div>`;

    const W = 540, H = 132, padL = 32, padR = 10, padT = 18, padB = 22;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const temps = hours.map((h) => h.tempC).filter((t) => t != null);
    const minT = Math.min(-4, ...temps) - 1;
    const maxT = Math.max(4, ...temps) + 1;
    const rangeT = maxT - minT || 1;
    const maxSnow = Math.max(2, ...hours.map((h) => h.snowCm || 0));
    const maxRain = Math.max(2, ...hours.map((h) => h.rainMm || 0));

    const xFor = (i) => padL + ((i + 0.5) / hours.length) * plotW;
    const yForTemp = (t) => padT + ((maxT - t) / rangeT) * plotH;
    const barW = Math.max(6, plotW / hours.length - 4);
    const zeroY = yForTemp(0);

    let bars = "";
    let labels = "";
    const linePts = [];

    hours.forEach((h, i) => {
      const cx = xFor(i);
      if ((h.snowCm || 0) > 0.05) {
        const bh = Math.max(3, (h.snowCm / maxSnow) * (plotH * 0.72));
        bars += `<rect x="${(cx - barW / 2).toFixed(1)}" y="${(padT + plotH - bh).toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" rx="2.5" fill="#0ea5e9" opacity="0.72"><title>${h.hour}:00 — Snow ${fmtSnow(h.snowCm, 1)}, Temp ${fmtTemp(h.tempC)}, FZ ${fmtElev(h.freezingM)}</title></rect>`;
      } else if ((h.rainMm || 0) > 0.05) {
        const bh = Math.max(3, (h.rainMm / maxRain) * (plotH * 0.55));
        bars += `<rect x="${(cx - barW / 2).toFixed(1)}" y="${(padT + plotH - bh).toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" rx="2.5" fill="#64748b" opacity="0.45"><title>${h.hour}:00 — Rain ${h.rainMm.toFixed(1)} mm, Temp ${fmtTemp(h.tempC)}, FZ ${fmtElev(h.freezingM)}</title></rect>`;
      }
      if (h.tempC != null) linePts.push(`${cx.toFixed(1)},${yForTemp(h.tempC).toFixed(1)}`);
      if (i % 4 === 0) {
        const hr = Number(h.hour);
        const txt = hr === 0 ? "12a" : hr === 12 ? "12p" : hr > 12 ? `${hr - 12}p` : `${hr}a`;
        labels += `<text x="${cx.toFixed(1)}" y="${H - 5}" text-anchor="middle" font-size="9.5" fill="#64748b" font-family="JetBrains Mono, monospace">${txt}</text>`;
      }
    });

    const zeroLine =
      zeroY >= padT && zeroY <= padT + plotH
        ? `<line x1="${padL}" y1="${zeroY.toFixed(1)}" x2="${W - padR}" y2="${zeroY.toFixed(1)}" stroke="#94a3b8" stroke-dasharray="3 3" stroke-width="1"/>
           <text x="${padL - 4}" y="${(zeroY + 3).toFixed(1)}" text-anchor="end" font-size="9" fill="#475569" font-family="JetBrains Mono, monospace">${state.unit === "imperial" ? "32°" : "0°"}</text>`
        : "";

    return `
      <svg class="chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Next 24 hours snowfall and temperature forecast for Cypress Nordic">
        <line x1="${padL}" y1="${padT}" x2="${W - padR}" y2="${padT}" stroke="#e2e8f0" stroke-width="1"/>
        <line x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}" stroke="#cbd5e1" stroke-width="1"/>
        <text x="${padL - 4}" y="${padT + 4}" text-anchor="end" font-size="8.5" fill="#94a3b8" font-family="JetBrains Mono, monospace">${fmtTempShort(maxT)}</text>
        <text x="${padL - 4}" y="${padT + plotH}" text-anchor="end" font-size="8.5" fill="#94a3b8" font-family="JetBrains Mono, monospace">${fmtTempShort(minT)}</text>
        ${zeroLine}
        ${bars}
        ${linePts.length > 1 ? `<polyline fill="none" stroke="#0f1d2e" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" points="${linePts.join(" ")}"/>` : ""}
        ${labels}
      </svg>
    `;
  }

  function buildVisCloudChartSvg(weather) {
    const hours = weather?.next24 || [];
    if (!hours.length) return "";
    const W = 540, H = 96, padL = 36, padR = 10, padT = 12, padB = 20;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const visCapM = 20000;
    const xFor = (i) => padL + ((i + 0.5) / hours.length) * plotW;
    const yForVis = (v) => padT + (1 - Math.min(visCapM, Math.max(0, v)) / visCapM) * plotH;
    const barW = Math.max(6, plotW / hours.length - 4);

    let bars = "", labels = "";
    const visPts = [];
    hours.forEach((h, i) => {
      const cx = xFor(i);
      const low = h.cloudLow ?? 0;
      const tot = h.cloudTotal ?? 0;
      const tip = `${h.hour}:00 — Vis ${fmtVis(h.visM)}, Low cloud ${low}%, Total cloud ${tot}%`;
      if (low > 2) {
        const bh = Math.max(2, (low / 100) * plotH);
        const fill = low >= 70 ? "#f59e0b" : "#94a3b8";
        bars += `<rect x="${(cx - barW / 2).toFixed(1)}" y="${(padT + plotH - bh).toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" rx="2" fill="${fill}" opacity="${low >= 70 ? "0.42" : "0.28"}"><title>${tip}</title></rect>`;
      }
      if (h.visM != null) visPts.push(`${cx.toFixed(1)},${yForVis(h.visM).toFixed(1)}`);
      if (i % 4 === 0) {
        const hr = Number(h.hour);
        const txt = hr === 0 ? "12a" : hr === 12 ? "12p" : hr > 12 ? `${hr - 12}p` : `${hr}a`;
        labels += `<text x="${cx.toFixed(1)}" y="${H - 4}" text-anchor="middle" font-size="9" fill="#64748b" font-family="JetBrains Mono, monospace">${txt}</text>`;
      }
    });

    const topLbl = state.unit === "imperial" ? "12mi+" : "20km+";
    const midLbl = state.unit === "imperial" ? "6mi" : "10km";
    return `
      <svg class="chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Next 24 hours visibility and low cloud cover for Cypress Nordic">
        <line x1="${padL}" y1="${padT}" x2="${W - padR}" y2="${padT}" stroke="#e2e8f0" stroke-width="1"/>
        <line x1="${padL}" y1="${(padT + plotH / 2).toFixed(1)}" x2="${W - padR}" y2="${(padT + plotH / 2).toFixed(1)}" stroke="#e2e8f0" stroke-dasharray="3 3" stroke-width="1"/>
        <line x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}" stroke="#cbd5e1" stroke-width="1"/>
        <text x="${padL - 4}" y="${padT + 4}" text-anchor="end" font-size="8" fill="#94a3b8" font-family="JetBrains Mono, monospace">${topLbl}</text>
        <text x="${padL - 4}" y="${(padT + plotH / 2 + 3).toFixed(1)}" text-anchor="end" font-size="8" fill="#94a3b8" font-family="JetBrains Mono, monospace">${midLbl}</text>
        <text x="${padL - 4}" y="${padT + plotH}" text-anchor="end" font-size="8" fill="#94a3b8" font-family="JetBrains Mono, monospace">0</text>
        ${bars}
        ${visPts.length > 1 ? `<polyline fill="none" stroke="#0284c7" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" points="${visPts.join(" ")}"/>` : ""}
        ${labels}
      </svg>
    `;
  }

  function buildVisCloudSectionHtml(wx) {
    const c = wx.current;
    const sky = skySummary(c.visM, c.cloudCover, c.cloudLow);
    const layers = [
      {
        name: "Low",
        sub: "< 3 km · Trail level",
        pct: c.cloudLow,
        cls: (c.cloudLow ?? 0) >= 70 ? "is-low-heavy" : "is-low-mid",
      },
      { name: "Mid", sub: "3–8 km deck", pct: c.cloudMid, cls: "" },
      { name: "High", sub: "> 8 km cirrus", pct: c.cloudHigh, cls: "" },
    ];
    const visRange =
      wx.visMinM != null && wx.visMaxM != null
        ? `${fmtVis(wx.visMinM)} – ${fmtVis(wx.visMaxM)}`
        : "—";

    return `
      <div class="vis-cloud-card">
        <div class="chart-head" style="margin-bottom:0">
          <span class="chart-title">Visibility &amp; Cloud Layers (${c.cloudCover != null ? `${c.cloudCover}% total` : "—"})</span>
          <span class="sky-pill ${sky.cls}">${sky.label}</span>
        </div>
        <div class="cloud-layers">
          ${layers
            .map(
              (l) => `
            <div class="cloud-layer">
              <div class="cloud-layer-head">
                <span class="cloud-layer-name">${l.name}</span>
                <span class="cloud-layer-pct mono">${l.pct != null ? `${l.pct}%` : "—"}</span>
              </div>
              <div class="cloud-bar-track">
                <div class="cloud-bar-fill ${l.cls}" style="width:${Math.max(0, Math.min(100, l.pct ?? 0))}%"></div>
              </div>
              <div class="cloud-layer-sub">${l.sub}</div>
            </div>
          `
            )
            .join("")}
        </div>
        <div>
          <div class="chart-head" style="margin-bottom:4px">
            <span class="chart-title" style="font-size:0.71rem">Next 24h Visibility &amp; Low Cloud</span>
            <div class="chart-legend">
              <span class="lg-item"><span class="lg-swatch" style="background:#0284c7;height:2px"></span>Vis</span>
              <span class="lg-item"><span class="lg-swatch" style="background:#f59e0b;opacity:0.65"></span>Low cloud</span>
              <span class="mono">Vis: ${visRange}</span>
            </div>
          </div>
          ${buildVisCloudChartSvg(wx)}
        </div>
      </div>
    `;
  }

  /* ============ RENDER TELEMETRY & TRAILS ============ */
  function renderStatusPills() {
    const wp = document.getElementById("pill-weather");
    const rp = document.getElementById("pill-reports");
    const fu = document.getElementById("footer-updated");

    wp.innerHTML =
      state.weatherMode === "live"
        ? `<span class="dot dot-live"></span><span>Open-Meteo Live</span>`
        : state.weatherMode === "error"
        ? `<span class="dot dot-error"></span><span>Open-Meteo Offline</span>`
        : `<span class="dot dot-loading"></span><span>Open-Meteo…</span>`;

    rp.innerHTML =
      state.reportMode === "live"
        ? `<span class="dot dot-live"></span><span>Nordic Live</span>`
        : state.reportMode === "snapshot"
        ? `<span class="dot dot-cached"></span><span>Nordic Snapshot</span>`
        : state.reportMode === "error"
        ? `<span class="dot dot-error"></span><span>Nordic Unavailable</span>`
        : `<span class="dot dot-loading"></span><span>Nordic Report…</span>`;

    const parts = [];
    if (state.weatherFetchedAt) parts.push(`Weather: ${formatLocalClock(state.weatherFetchedAt)}`);
    if (state.reportFetchedAt) {
      parts.push(
        `${state.reportMode === "snapshot" ? "Nordic snapshot" : "Nordic"}: ${formatLocalClock(state.reportFetchedAt)}`
      );
    }
    fu.textContent = parts.length ? parts.join("  ·  ") : "Fetching live data…";
  }

  function renderTelemetry() {
    renderStatusPills();
    const n = state.nordic;
    const wx = state.weather;

    // Header
    const header = document.getElementById("header-nordic");
    header.innerHTML = `
      <div class="resort-title-group">
        <div class="resort-title-row">
          <h2 id="heading-nordic">Cypress Nordic</h2>
          <span class="badge ${statusBadgeClass(n?.status)}">${esc(n?.status || "Loading")}</span>
        </div>
        <div class="resort-submeta">
          <span>${esc(NORDIC.area)}</span>
          <span>·</span>
          <span class="mono">Base ${fmtElev(NORDIC.baseElevM)} → Upper Trails ${fmtElev(NORDIC.upperElevM)}</span>
          ${n?.reportedAt ? `<span>·</span><span>Reported ${esc(n.reportedAt)}</span>` : ""}
        </div>
      </div>
      <div class="resort-links">
        <a class="link-btn" href="${esc(NORDIC.reportUrl)}" target="_blank" rel="noopener">Official Nordic Report ↗</a>
        <a class="link-btn" href="${esc(NORDIC.camsUrl)}" target="_blank" rel="noopener">Official Webcams ↗</a>
      </div>
    `;

    // Full Condition Report
    const annEl = document.getElementById("announce-nordic");
    if (n?.announcement) {
      annEl.classList.remove("hidden");
      annEl.innerHTML = `<span class="announcement-label">Nordic Condition Report</span><div class="announcement-text">${esc(n.announcement)}</div>`;
    } else {
      annEl.classList.add("hidden");
      annEl.innerHTML = "";
    }

    // Nordic Snow Summary Panel
    const repEl = document.getElementById("report-panel-nordic");
    if (!n) {
      repEl.innerHTML = `
        <div class="panel-head"><h3 class="panel-title">Official Nordic Snow &amp; Trails</h3></div>
        <div class="loading-note">Loading Cypress Nordic report…</div>
      `;
    } else {
      const sf = n.baseSnowfallCm || {};
      repEl.innerHTML = `
        <div class="panel-head" style="margin-bottom:0">
          <h3 class="panel-title">Official Nordic Snow &amp; Trails</h3>
          <span class="muted mono" style="font-size:0.72rem">${n._live ? "Live feed" : "Snapshot"}</span>
        </div>

        <div class="snow-kpis">
          <div class="kpi-box primary">
            <div class="kpi-label">Nordic Base</div>
            <div class="kpi-value mono">${fmtSnow(n.baseDepthCm)}</div>
            <div class="kpi-sub">Hollyburn snowpack</div>
          </div>
          <div class="kpi-box">
            <div class="kpi-label">Trails Open</div>
            <div class="kpi-value mono">${n.trailsOpen}/${n.trailsTotal}</div>
            <div class="kpi-sub">${n.trailsTrackset} trackset</div>
          </div>
          <div class="kpi-box">
            <div class="kpi-label">Groomed</div>
            <div class="kpi-value mono">${n.trailsGroomed}/${n.trailsTotal}</div>
            <div class="kpi-sub">Classic &amp; skate</div>
          </div>
          <div class="kpi-box">
            <div class="kpi-label">24hr Snow (915 m)</div>
            <div class="kpi-value mono">${fmtSnow(sf.hours24)}</div>
            ${sf.overnight != null ? `<div class="kpi-sub mono">Overnight: ${fmtSnow(sf.overnight)}</div>` : ""}
          </div>
          <div class="kpi-box">
            <div class="kpi-label">7-Day Snow (915 m)</div>
            <div class="kpi-value mono">${fmtSnow(sf.days7)}</div>
            ${sf.hours48 != null ? `<div class="kpi-sub mono">48hr: ${fmtSnow(sf.hours48)}</div>` : ""}
          </div>
          <div class="kpi-box">
            <div class="kpi-label">Season Total (915 m)</div>
            <div class="kpi-value mono">${fmtSnow(sf.season)}</div>
          </div>
        </div>

        <div class="ops-row">
          ${n.surface ? `<div class="ops-item"><span class="ops-label">Surface (915 m)</span><span class="ops-val">${esc(n.surface)}</span></div>` : ""}
          <div class="ops-item"><span class="ops-label">Snowfall Gauge</span><span class="ops-val">Cypress Base (915 m) nearest Nordic elevation</span></div>
        </div>
      `;
    }

    // Open-Meteo Weather Panel
    const wxEl = document.getElementById("weather-panel-nordic");
    if (!wx) {
      wxEl.innerHTML = `
        <div class="panel-head"><h3 class="panel-title">Open-Meteo Hollyburn Weather</h3></div>
        <div class="loading-note">${
          state.weatherMode === "error"
            ? "Could not reach Open-Meteo API. Click Refresh to retry."
            : "Fetching live Hollyburn Ridge forecast from Open-Meteo…"
        }</div>
      `;
    } else {
      const c = wx.current;
      const [wDesc, wEmoji] = wmoInfo(c.weatherCode);
      const fz = freezingAssessment(c.freezingM);
      const fzRange =
        wx.fzMinM != null && wx.fzMaxM != null
          ? `${fmtElev(wx.fzMinM)} – ${fmtElev(wx.fzMaxM)}`
          : "—";

      const daysHtml = wx.daily
        .map((d, idx) => {
          const dt = new Date(`${d.date}T12:00:00`);
          const dayLbl =
            idx === 0
              ? "Today"
              : new Intl.DateTimeFormat("en-CA", { weekday: "short" }).format(dt);
          const [, icon] = wmoInfo(d.weatherCode);
          const hasSnow = d.snowSumCm >= 0.5;
          let skyBadge = "";
          let skyCls = "";
          if (d.skiMinVisM != null && d.skiMinVisM < 1500 && (d.skiLowCloudPct ?? 0) >= 65) {
            skyBadge = "🌫️ Fog";
            skyCls = "is-fog";
          } else if (d.sunshineHours != null && d.sunshineHours >= 3 && (d.skiLowCloudPct ?? 100) < 55) {
            skyBadge = `☀️ ${d.sunshineHours}h`;
            skyCls = "is-sun";
          } else if (d.skiCloudPct != null) {
            skyBadge = `☁️ ${d.skiCloudPct}%`;
          }
          const tip = `${d.date}: High ${fmtTemp(d.tempMaxC)}, Low ${fmtTemp(d.tempMinC)}, Snow ${fmtSnow(d.snowSumCm, 1)}, Ski-hr cloud ${d.skiCloudPct ?? "—"}% (low ${d.skiLowCloudPct ?? "—"}%), Min vis ${fmtVis(d.skiMinVisM)}, Sun ${d.sunshineHours ?? 0}h`;
          return `
            <div class="day-tile ${hasSnow ? "has-snow" : ""}" title="${esc(tip)}">
              <div class="day-name">${dayLbl}</div>
              <div class="day-icon">${icon}</div>
              <div class="day-snow mono ${hasSnow ? "" : "none"}">${hasSnow ? fmtSnow(d.snowSumCm, d.snowSumCm < 10 ? 1 : 0) : "—"}</div>
              <div class="day-temps mono">${fmtTempShort(d.tempMaxC)} <span class="low">${fmtTempShort(d.tempMinC)}</span></div>
              ${skyBadge ? `<div class="day-sky ${skyCls}">${skyBadge}</div>` : ""}
            </div>
          `;
        })
        .join("");

      const visTag = visCategory(c.visM);

      wxEl.innerHTML = `
        <div class="panel-head" style="margin-bottom:0">
          <h3 class="panel-title">Open-Meteo Hollyburn Weather</h3>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <span class="fz-tag ${fz.cls}">${fz.label}</span>
            <a class="cam-mini-btn" href="./weather.html?loc=nordic">Detailed Forecast →</a>
          </div>
        </div>

        <div class="weather-current">
          <div class="weather-hero">
            <div class="weather-icon" aria-hidden="true">${wEmoji}</div>
            <div>
              <div class="weather-temp-main mono">${fmtTemp(c.baseTempC)}</div>
              <div class="weather-cond">${esc(wDesc)} · Nordic Base (${fmtElev(NORDIC.baseElevM)})</div>
            </div>
          </div>

          <div class="weather-meta-grid">
            <div class="w-meta">
              <span>Upper Trails (${fmtElev(NORDIC.upperElevM)})</span>
              <span class="mono">${fmtTemp(c.upperTempC)}</span>
            </div>
            <div class="w-meta">
              <span>Feels Like</span>
              <span class="mono">${fmtTemp(c.baseFeelsC)}</span>
            </div>
            <div class="w-meta">
              <span>Wind</span>
              <span class="mono">${windDirLabel(c.windDirDeg)} ${fmtWind(c.windSpeedKmh)} (G${Math.round(state.unit === "imperial" ? (c.windGustsKmh || 0) * 0.621371 : c.windGustsKmh || 0)})</span>
            </div>
            <div class="w-meta">
              <span>Freezing Level</span>
              <span class="mono">${fmtElev(c.freezingM)}</span>
            </div>
            <div class="w-meta">
              <span>Next 24h Snow</span>
              <span class="mono">${fmtSnow(wx.snow24hForecastCm, 1)}</span>
            </div>
            <div class="w-meta">
              <span>Visibility</span>
              <span class="mono">${fmtVis(c.visM)}${visTag ? ` · ${visTag}` : ""}</span>
            </div>
          </div>
        </div>

        ${buildVisCloudSectionHtml(wx)}

        <div class="chart-card">
          <div class="chart-head">
            <span class="chart-title">Next 24h Nordic Base Snowfall &amp; Temp</span>
            <div class="chart-legend">
              <span class="lg-item"><span class="lg-swatch" style="background:#0ea5e9"></span>Snow</span>
              <span class="lg-item"><span class="lg-swatch" style="background:#64748b"></span>Rain</span>
              <span class="lg-item"><span class="lg-swatch" style="background:#0f1d2e;height:2px"></span>Temp</span>
              <span class="mono">FZ: ${fzRange}</span>
            </div>
          </div>
          ${buildHourlyChartSvg(wx)}
        </div>

        <div>
          <div class="kpi-label" style="margin-bottom:6px">7-Day Nordic Base Forecast</div>
          <div class="forecast-7d">${daysHtml}</div>
        </div>
      `;
    }

    renderTrailsDirectory();
  }

  function diffDotClass(diff) {
    if (/advanced|expert/i.test(diff)) return "diff-advanced";
    if (/inter/i.test(diff)) return "diff-intermediate";
    return "diff-novice";
  }

  function renderTrailsDirectory() {
    const block = document.getElementById("trails-block-nordic");
    const n = state.nordic;
    if (!n?.areas?.length) {
      block.innerHTML = `<div class="loading-note">Loading Nordic trail status…</div>`;
      return;
    }

    const filterFn = (t) => {
      if (state.trailFilter === "open") return /^open$/i.test(t.status);
      if (state.trailFilter === "trackset") return t.trackset;
      if (state.trailFilter === "groomed") return t.groomed;
      return true;
    };

    const filters = [
      { id: "all", label: `All (${n.trailsTotal})` },
      { id: "open", label: `Open (${n.trailsOpen})` },
      { id: "trackset", label: `Trackset (${n.trailsTrackset})` },
      { id: "groomed", label: `Groomed (${n.trailsGroomed})` },
    ];

    const zonesHtml = n.areas
      .map((area) => {
        const filtered = area.trails.filter(filterFn);
        if (!filtered.length) return "";
        const rows = filtered
          .map((t) => {
            const isOpen = /^open$/i.test(t.status);
            return `
              <li class="trail-row ${isOpen ? "is-open" : "is-closed"}">
                <div class="trail-name-wrap">
                  <span class="diff-dot ${diffDotClass(t.difficulty)}" title="${esc(t.difficulty)}"></span>
                  <span class="trail-name">${esc(t.name)}</span>
                </div>
                <div class="trail-badges">
                  ${t.trackset ? `<span class="trail-tag trail-tag-track">Trackset</span>` : ""}
                  ${t.groomed ? `<span class="trail-tag">Groomed</span>` : ""}
                  <span class="trail-status-pill ${isOpen ? "trail-open" : "trail-closed"}">${esc(t.status)}</span>
                </div>
              </li>
            `;
          })
          .join("");

        return `
          <div class="zone-card">
            <div class="zone-head">
              <h4>${esc(area.name)}</h4>
              <span class="zone-count mono">${area.openCount}/${area.totalCount} open</span>
            </div>
            <ul class="trail-list">${rows}</ul>
          </div>
        `;
      })
      .filter(Boolean)
      .join("");

    block.innerHTML = `
      <div class="panel-head" style="margin-bottom:0">
        <h3 class="panel-title">Cross-Country Trail Status</h3>
        <div class="cam-toolbar" role="group" aria-label="Filter Nordic trails">
          ${filters
            .map(
              (f) =>
                `<button type="button" class="chip ${state.trailFilter === f.id ? "active" : ""}" data-trail-filter="${f.id}">${f.label}</button>`
            )
            .join("")}
        </div>
      </div>

      <div class="trail-legend">
        <span class="lg-item"><span class="diff-dot diff-novice"></span>Novice</span>
        <span class="lg-item"><span class="diff-dot diff-intermediate"></span>Intermediate</span>
        <span class="lg-item"><span class="diff-dot diff-advanced"></span>Advanced</span>
      </div>

      <div class="nordic-zones-grid">
        ${zonesHtml || `<div class="loading-note">No trails match this filter right now.</div>`}
      </div>
    `;
  }

  function renderProtocolBanner() {
    if (!IS_FILE_PROTOCOL) return;
    const banner = document.getElementById("protocol-banner");
    if (!banner) return;
    const serveCmd = "python3 -m http.server 8765";
    banner.classList.remove("hidden");
    banner.innerHTML = `
      <div>
        <strong>Opened via <code>file://</code></strong> — YouTube requires an HTTP Referer for embedded streams. Showing live preview links; run <code>${serveCmd}</code> and open <code>http://localhost:8765/nordic.html</code> for inline video.
      </div>
      <div class="protocol-banner-actions">
        <button type="button" class="cam-mini-btn" id="btn-copy-serve">Copy Command</button>
        <button type="button" class="cam-mini-btn" id="btn-dismiss-banner">Dismiss</button>
      </div>
    `;
    document.getElementById("btn-copy-serve")?.addEventListener("click", (e) => {
      navigator.clipboard?.writeText(serveCmd).catch(() => {});
      e.currentTarget.textContent = "Copied!";
      setTimeout(() => {
        if (e.currentTarget) e.currentTarget.textContent = "Copy Command";
      }, 1500);
    });
    document.getElementById("btn-dismiss-banner")?.addEventListener("click", () => {
      banner.classList.add("hidden");
    });
  }

  function bindEvents() {
    document.querySelectorAll("[data-unit]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const unit = btn.dataset.unit;
        if (unit === state.unit) return;
        state.unit = unit;
        document
          .querySelectorAll("[data-unit]")
          .forEach((b) => b.classList.toggle("active", b.dataset.unit === unit));
        renderTelemetry();
      });
    });

    document.addEventListener("click", (e) => {
      const tf = e.target.closest("[data-trail-filter]");
      if (tf) {
        state.trailFilter = tf.dataset.trailFilter;
        renderTrailsDirectory();
        return;
      }

      const retryBtn = e.target.closest("[data-retry-cam]");
      if (retryBtn) {
        const camId = retryBtn.dataset.retryCam;
        state.failedCams.delete(camId);
        renderWebcams();
        return;
      }

      const camBtn = e.target.closest("[data-cam]");
      if (camBtn) {
        const camId = camBtn.dataset.cam;
        if (state.activeCams.includes(camId)) {
          if (state.activeCams.length > 1) {
            state.activeCams = state.activeCams.filter((id) => id !== camId);
          }
        } else {
          state.activeCams = [...state.activeCams, camId];
        }
        renderWebcams();
      }
    });

    document.getElementById("btn-refresh").addEventListener("click", () => refreshAll(true));
  }

  async function refreshAll(forceFresh = false) {
    const btn = document.getElementById("btn-refresh");
    btn.classList.add("spinning");
    btn.disabled = true;

    await Promise.allSettled([
      fetchOpenMeteo().catch((err) => {
        console.warn("Open-Meteo error:", err);
        state.weatherMode = "error";
      }),
      refreshNordicLive(forceFresh).catch((err) => {
        console.warn("Nordic report error:", err);
      }),
    ]);

    renderTelemetry();
    btn.classList.remove("spinning");
    btn.disabled = false;
  }

  async function init() {
    renderProtocolBanner();
    renderWebcams();
    bindEvents();
    await loadInitialSnapshot();
    renderTelemetry();
    await refreshAll();

    setInterval(() => {
      fetchOpenMeteo().then(renderTelemetry).catch(() => {});
    }, 15 * 60 * 1000);
  }

  init();
})();
