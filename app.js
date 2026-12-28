/* North Shore Snow & Cams — Static Client App
 * Live Open-Meteo weather (base & summit) + official webcams + live/cached snow reports
 * for Cypress Mountain, Grouse Mountain, and Mt Seymour (Vancouver, BC).
 */

(() => {
  "use strict";

  // YouTube requires an HTTP Referer on embedded players and shows "Error 153" when opened via file://
  const IS_FILE_PROTOCOL = location.protocol === "file:";

  const RESORTS = [
    {
      id: "cypress",
      name: "Cypress Mountain",
      area: "West Vancouver",
      lat: 49.396,
      lon: -123.2045,
      baseElevM: 915,
      midElevM: 1275,
      summitElevM: 1440,
      baseElevLabel: "Base",
      summitElevLabel: "Summit",
      reportUrl: "https://www.cypressmountain.com/mountain-report",
      camsUrl: "https://www.cypressmountain.com/webcams",
      liveApiUrl:
        "https://www.cypressmountain.com/api/reportpal?resortName=cy&useReportPal=true",
      defaultCams: IS_FILE_PROTOCOL
        ? ["cy-sky", "cy-eagle"]
        : ["cy-eagle", "cy-mid-stake"],
      cams: [
        {
          id: "cy-eagle",
          name: "Eagle Chair",
          desc: "Downhill slopes & Eagle Express",
          type: "youtube",
          youtubeId: "GTQQdQ8VVKI",
          url: "https://www.youtube.com/embed/GTQQdQ8VVKI?autoplay=1&mute=1&rel=0&playsinline=1",
          externalUrl: "https://www.youtube.com/watch?v=GTQQdQ8VVKI",
        },
        {
          id: "cy-mid-stake",
          name: "Mid-Mtn Snow Stake",
          desc: "1,275 m alpine snowfall gauge",
          type: "youtube",
          youtubeId: "wtMOCL1acUQ",
          url: "https://www.youtube.com/embed/wtMOCL1acUQ?autoplay=1&mute=1&rel=0&playsinline=1",
          externalUrl: "https://www.youtube.com/watch?v=wtMOCL1acUQ",
        },
        {
          id: "cy-sky",
          name: "Sky Chair (Mt Strachan)",
          desc: "Summit panoramic Skaping cam",
          type: "iframe",
          url: "https://www.skaping.com/cypress-mountain/mount-strachan",
        },
        {
          id: "cy-lions",
          name: "Lions Chair",
          desc: "Lions Express lift & trails",
          type: "youtube",
          youtubeId: "qJTtV3jTWzI",
          url: "https://www.youtube.com/embed/qJTtV3jTWzI?autoplay=1&mute=1&rel=0&playsinline=1",
          externalUrl: "https://www.youtube.com/watch?v=qJTtV3jTWzI",
        },
        {
          id: "cy-plaza",
          name: "Plaza Camera",
          desc: "Base lodge & plaza area",
          type: "youtube",
          youtubeId: "OSKgIDnBwwQ",
          url: "https://www.youtube.com/embed/OSKgIDnBwwQ?autoplay=1&mute=1&rel=0&playsinline=1",
          externalUrl: "https://www.youtube.com/watch?v=OSKgIDnBwwQ",
        },
        {
          id: "cy-base-stake",
          name: "Base Snow Stake",
          desc: "915 m base area snow ruler",
          type: "youtube",
          youtubeId: "Vk7lEg9VW9U",
          url: "https://www.youtube.com/embed/Vk7lEg9VW9U?autoplay=1&mute=1&rel=0&playsinline=1",
          externalUrl: "https://www.youtube.com/watch?v=Vk7lEg9VW9U",
        },
        {
          id: "cy-nordic",
          name: "Nordic Area",
          desc: "Hollyburn cross-country trails",
          type: "youtube",
          youtubeId: "VO_KHtz7Ths",
          url: "https://www.youtube.com/embed/VO_KHtz7Ths?autoplay=1&mute=1&rel=0&playsinline=1",
          externalUrl: "https://www.youtube.com/watch?v=VO_KHtz7Ths",
        },
      ],
    },
    {
      id: "grouse",
      name: "Grouse Mountain",
      area: "North Vancouver",
      lat: 49.3796,
      lon: -123.0818,
      baseElevM: 866,
      midElevM: 1100,
      summitElevM: 1231,
      baseElevLabel: "Ski Base",
      summitElevLabel: "Peak",
      reportUrl: "https://www.grousemountain.com/current_conditions",
      camsUrl: "https://www.grousemountain.com/web-cams",
      liveApiUrl: "https://www.grousemountain.com/current_conditions",
      defaultCams: ["gr-peak", "gr-gravity"],
      cams: [
        {
          id: "gr-peak",
          name: "Peak Cam",
          desc: "View from the Peak of Vancouver",
          type: "iframe",
          url: "https://www.skaping.com/grouse-mountain/peak-cam",
        },
        {
          id: "gr-gravity",
          name: "Gravity Cam (The Cut)",
          desc: "Top of The Cut & city overlook",
          type: "iframe",
          url: "https://www.skaping.com/grouse-mountain-gravity-cam/live",
        },
        {
          id: "gr-chalet",
          name: "Chalet Cam",
          desc: "Mountaintop chalet & skating pond",
          type: "iframe",
          url: "https://relay.ozolio.com/pub.api?cmd=embed&oid=EMB_KCRL0000012E",
          fallbackSnapshot: "https://relay.ozolio.com/pub.cgi?cmd=img&cid=CID_YBLM00000045",
        },
        {
          id: "gr-zips",
          name: "Zips Cam",
          desc: "Blue Grouse Lake & slopes",
          type: "iframe",
          url: "https://www.skaping.com/grouse-mountain/zips-cam/live",
        },
      ],
    },
    {
      id: "seymour",
      name: "Mt Seymour",
      area: "North Vancouver",
      lat: 49.3961,
      lon: -122.9444,
      baseElevM: 935,
      midElevM: 1065,
      summitElevM: 1265,
      baseElevLabel: "Base",
      summitElevLabel: "Summit",
      reportUrl: "https://mtseymour.ca/the-mountain/todays-conditions-hours",
      camsUrl: "https://mtseymour.ca/the-mountain/todays-conditions-hours",
      liveApiUrl: "https://mtseymour.ca/the-mountain/todays-conditions-hours",
      defaultCams: ["sy-stoke", "sy-mystery"],
      cams: [
        {
          id: "sy-stoke",
          name: "Stoke-O-Meter Live",
          desc: "Official YouTube snow stake stream (cleared 9 pm)",
          type: "youtube",
          youtubeId: "yQdKq9NuEa0",
          url: "https://www.youtube.com/embed/yQdKq9NuEa0?autoplay=1&mute=1&rel=0&playsinline=1",
          externalUrl: "https://www.youtube.com/watch?v=yQdKq9NuEa0",
        },
        {
          id: "sy-mystery",
          name: "Mystery Peak Live",
          desc: "Official YouTube summit live stream",
          type: "youtube",
          youtubeId: "vLawo-FrBKk",
          url: "https://www.youtube.com/embed/vLawo-FrBKk?autoplay=1&mute=1&rel=0&playsinline=1",
          externalUrl: "https://www.youtube.com/watch?v=vLawo-FrBKk",
          fallbackSnapshot: "https://mysterypeak.mtseymour.ca/jpg/image.jpg",
          fallbackLabel: "Mystery Peak live camera snapshot (auto-refreshes every 60s)",
        },
      ],
    },
  ];

  const state = {
    unit: "metric", // 'metric' | 'imperial'
    view: "full", // 'full' | 'cams'
    wallFilter: "all",
    reports: {},
    reportsMode: "loading", // 'live' | 'snapshot' | 'partial' | 'error'
    reportsFetchedAt: null,
    weather: {}, // keyed by resort.id -> { summit, base }
    weatherMode: "loading", // 'live' | 'error'
    weatherFetchedAt: null,
    activeCams: Object.fromEntries(RESORTS.map((r) => [r.id, [...r.defaultCams]])),
    showAllCams: Object.fromEntries(RESORTS.map((r) => [r.id, false])),
    // Track YouTube/live cameras that errored so they automatically fall back to backup snapshots
    failedCams: new Map(), // camId -> reason string
    imageCacheBust: Date.now(),
  };

  function findCamById(camId) {
    for (const r of RESORTS) {
      const cam = r.cams.find((c) => c.id === camId);
      if (cam) return { resort: r, cam };
    }
    return null;
  }

  /* ============ FORMATTERS & WMO CODES ============ */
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

  function fmtSnow(cm, decimals = 0) {
    if (cm === null || cm === undefined || Number.isNaN(cm)) return "—";
    if (state.unit === "imperial") {
      const inches = cm / 2.54;
      const val = inches < 10 && decimals === 0 ? inches.toFixed(1) : inches.toFixed(decimals);
      return `${val} in`;
    }
    return `${Number(cm).toFixed(decimals)} cm`;
  }

  function fmtTemp(c) {
    if (c === null || c === undefined || Number.isNaN(c)) return "—";
    if (state.unit === "imperial") {
      return `${Math.round((c * 9) / 5 + 32)}°F`;
    }
    const rounded = Math.round(c * 10) / 10;
    return `${rounded}°C`;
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
    if (state.unit === "imperial") {
      return `${Math.round(kmh * 0.621371)} mph`;
    }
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
    return dirs[Math.round(((deg % 360) / 45)) % 8];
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

  function toNum(v) {
    if (v === null || v === undefined || v === "") return null;
    const m = String(v).match(/-?\d+(?:\.\d+)?/);
    return m ? Number(m[0]) : null;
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

  function cleanCypressAnnouncement(rawHtml) {
    const cleaned = htmlToCleanText(rawHtml)
      .split("\n")
      .filter(
        (line) =>
          !/^(HOURS OF OPERATION|NORDIC AREA MOUNTAIN REPORT)$/i.test(line.trim())
      )
      .join("\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
    return cleaned || null;
  }

  /* ============ OPEN-METEO LIVE FETCH ============ */
  async function fetchOpenMeteo() {
    const lats = [];
    const lons = [];
    const elevs = [];
    for (const r of RESORTS) {
      // Summit then Base for each resort
      lats.push(r.lat, r.lat);
      lons.push(r.lon, r.lon);
      elevs.push(r.summitElevM, r.baseElevM);
    }

    const params = new URLSearchParams({
      latitude: lats.join(","),
      longitude: lons.join(","),
      elevation: elevs.join(","),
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

    const url = `https://api.open-meteo.com/v1/forecast?${params.toString()}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(12000) });
    if (!res.ok) throw new Error(`Open-Meteo HTTP ${res.status}`);
    const payload = await res.json();
    const list = Array.isArray(payload) ? payload : [payload];

    RESORTS.forEach((resort, idx) => {
      const summit = list[idx * 2];
      const base = list[idx * 2 + 1];
      if (summit && base) {
        state.weather[resort.id] = normalizeWeather(summit, base);
      }
    });

    state.weatherMode = "live";
    state.weatherFetchedAt = new Date().toISOString();
  }

  function normalizeWeather(summit, base) {
    const curTime = summit.current?.time || "";
    const curHourPrefix = curTime.slice(0, 13); // YYYY-MM-DDTHH
    const times = summit.hourly?.time || [];
    let startIdx = times.findIndex((t) => t.startsWith(curHourPrefix));
    if (startIdx < 0) startIdx = 0;

    const next24 = [];
    for (let i = startIdx; i < Math.min(startIdx + 24, times.length); i++) {
      next24.push({
        time: times[i],
        hour: times[i].slice(11, 13),
        tempC: summit.hourly.temperature_2m?.[i] ?? null,
        snowCm: summit.hourly.snowfall?.[i] ?? 0,
        rainMm: summit.hourly.rain?.[i] ?? 0,
        precipProb: summit.hourly.precipitation_probability?.[i] ?? 0,
        freezingM: summit.hourly.freezing_level_height?.[i] ?? null,
        visM: summit.hourly.visibility?.[i] ?? null,
        cloudTotal: summit.hourly.cloud_cover?.[i] ?? null,
        cloudLow: summit.hourly.cloud_cover_low?.[i] ?? null,
        cloudMid: summit.hourly.cloud_cover_mid?.[i] ?? null,
        cloudHigh: summit.hourly.cloud_cover_high?.[i] ?? null,
        windKmh: summit.hourly.wind_speed_10m?.[i] ?? null,
      });
    }

    const freezingNowM = next24[0]?.freezingM ?? null;
    const snow24hForecastCm = next24.reduce((sum, h) => sum + (h.snowCm || 0), 0);
    const fzVals = next24.map((h) => h.freezingM).filter((v) => v != null);
    const fzMinM = fzVals.length ? Math.min(...fzVals) : null;
    const fzMaxM = fzVals.length ? Math.max(...fzVals) : null;

    const visVals = next24.map((h) => h.visM).filter((v) => v != null);
    const visMinM = visVals.length ? Math.min(...visVals) : null;
    const visMaxM = visVals.length ? Math.max(...visVals) : null;

    const daily = (summit.daily?.time || []).map((dateStr, i) => {
      // Summarize daytime ski hours (9am–4pm) for cloud cover & visibility
      const skiIdxs = [];
      for (let j = 0; j < times.length; j++) {
        if (!times[j].startsWith(dateStr)) continue;
        const hr = Number(times[j].slice(11, 13));
        if (hr >= 9 && hr <= 16) skiIdxs.push(j);
      }
      const avg = (arr) =>
        arr.length ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : null;
      const dayCloud = avg(
        skiIdxs.map((j) => summit.hourly.cloud_cover?.[j]).filter((v) => v != null)
      );
      const dayLowCloud = avg(
        skiIdxs.map((j) => summit.hourly.cloud_cover_low?.[j]).filter((v) => v != null)
      );
      const dayVisArr = skiIdxs
        .map((j) => summit.hourly.visibility?.[j])
        .filter((v) => v != null);
      const dayMinVisM = dayVisArr.length ? Math.min(...dayVisArr) : null;

      return {
        date: dateStr,
        weatherCode: summit.daily.weather_code?.[i],
        tempMaxC: summit.daily.temperature_2m_max?.[i],
        tempMinC: summit.daily.temperature_2m_min?.[i],
        snowSumCm: summit.daily.snowfall_sum?.[i] ?? 0,
        precipSumMm: summit.daily.precipitation_sum?.[i] ?? 0,
        windMaxKmh: summit.daily.wind_speed_10m_max?.[i] ?? null,
        sunshineHours:
          summit.daily.sunshine_duration?.[i] != null
            ? Math.round((summit.daily.sunshine_duration[i] / 3600) * 10) / 10
            : null,
        skiCloudPct: dayCloud,
        skiLowCloudPct: dayLowCloud,
        skiMinVisM: dayMinVisM,
      };
    });

    return {
      summitElevM: summit.elevation,
      baseElevM: base.elevation,
      current: {
        time: curTime,
        summitTempC: summit.current?.temperature_2m,
        summitFeelsC: summit.current?.apparent_temperature,
        baseTempC: base.current?.temperature_2m,
        weatherCode: summit.current?.weather_code,
        cloudCover: summit.current?.cloud_cover,
        cloudLow: next24[0]?.cloudLow ?? null,
        cloudMid: next24[0]?.cloudMid ?? null,
        cloudHigh: next24[0]?.cloudHigh ?? null,
        visM: summit.current?.visibility ?? next24[0]?.visM ?? null,
        windSpeedKmh: summit.current?.wind_speed_10m,
        windGustsKmh: summit.current?.wind_gusts_10m,
        windDirDeg: summit.current?.wind_direction_10m,
        freezingM: freezingNowM,
      },
      next24,
      snow24hForecastCm,
      fzMinM,
      fzMaxM,
      visMinM,
      visMaxM,
      daily,
    };
  }

  /* ============ SNOW REPORTS: SNAPSHOT + LIVE CORS VIA r.jina.ai ============ */
  async function loadInitialSnapshot() {
    if (window.__INITIAL_SNOW_REPORTS__?.resorts) {
      state.reports = structuredClone(window.__INITIAL_SNOW_REPORTS__.resorts);
      state.reportsFetchedAt = window.__INITIAL_SNOW_REPORTS__.fetchedAt || null;
      state.reportsMode = "snapshot";
    }
    // Over HTTP/HTTPS also try fetching data/snow-reports.json in case it was updated by CI/cron
    if (location.protocol === "http:" || location.protocol === "https:") {
      try {
        const res = await fetch(`./data/snow-reports.json?t=${Date.now()}`, {
          signal: AbortSignal.timeout(4000),
        });
        if (res.ok) {
          const json = await res.json();
          if (json?.resorts) {
            state.reports = json.resorts;
            state.reportsFetchedAt = json.fetchedAt || state.reportsFetchedAt;
            state.reportsMode = "snapshot";
          }
        }
      } catch {
        // Fallback already populated from window.__INITIAL_SNOW_REPORTS__
      }
    }
  }

  async function fetchViaJina(url) {
    const res = await fetch(`https://r.jina.ai/${url}`, {
      headers: { Accept: "text/plain" },
      signal: AbortSignal.timeout(14000),
    });
    if (!res.ok) throw new Error(`Proxy HTTP ${res.status}`);
    return res.text();
  }

  function parseCypressJina(text) {
    const jsonStart = text.indexOf('{"name":');
    if (jsonStart < 0) throw new Error("Cypress JSON payload not found");
    // r.jina.ai renders HTML entities/linebreaks inside JSON strings as literal control chars
    const sanitized = text.slice(jsonStart).trim().replace(/[\x00-\x1f]/g, " ");
    const data = JSON.parse(sanitized);

    const rw = data.currentConditions?.resortwide || {};
    const locs = data.currentConditions?.resortLocations?.location || [];
    const mid = locs.find((l) => /mid/i.test(l.name)) || locs[0] || {};
    const base = locs.find((l) => /base/i.test(l.name)) || {};
    const nordic = locs.find((l) => /nordic/i.test(l.name)) || {};
    const pick = (f) =>
      toNum(mid?.[f]?.centimeters) ?? toNum(base?.[f]?.centimeters);

    const lifts = [];
    for (const area of data.facilities?.areas?.area || []) {
      for (const l of area?.lifts?.lift || []) {
        if (!l?.name) continue;
        lifts.push({
          name: l.name,
          status: l.status || "Unknown",
          hours: l.openTime && l.closeTime ? `${l.openTime}–${l.closeTime}` : null,
        });
      }
    }

    const primaryComment = (data.comments?.comment || []).find(
      (c) => c.background === "Primary" || c.name === "Comment"
    );
    const cleanComment = primaryComment
      ? cleanCypressAnnouncement(primaryComment.text)
      : null;

    return {
      id: "cypress",
      name: "Cypress Mountain",
      status: data.operations?.resortStatus || "Check Resort",
      reportedAt: data.updated ? formatLocalClock(data.updated) : null,
      reportedIso: data.updated || null,
      sourceUrl: "https://www.cypressmountain.com/mountain-report",
      conditions:
        [mid?.primarySurface, base?.primarySurface]
          .filter(Boolean)
          .filter((v, i, a) => a.indexOf(v) === i)
          .join(" · ") || null,
      visibility: null,
      resortTempC: null,
      snowfallCm: {
        overnight: pick("snowOverNight"),
        hours12: pick("snow12Hours"),
        hours24: pick("snow24Hours"),
        hours48: pick("snow48Hours"),
        days7: pick("snow7Days"),
        season: pick("snowSeasonTotal"),
      },
      snowDepthCm: {
        primary: toNum(mid?.base?.centimeters) || toNum(base?.base?.centimeters),
        primaryLabel: "Mid-Mtn Base",
        secondary: toNum(nordic?.base?.centimeters),
        secondaryLabel:
          toNum(nordic?.base?.centimeters) != null ? "Nordic Base" : null,
      },
      secondarySnowNote:
        toNum(base?.snow24Hours?.centimeters) != null
          ? `Base (915 m): ${toNum(base.snow24Hours.centimeters)} cm in 24h`
          : null,
      liftsOpen: rw.numLiftsOpen ?? lifts.filter((l) => /open/i.test(l.status)).length,
      liftsTotal: rw.numLiftsTotal ?? lifts.length,
      runsOpen: rw.numTrailsOpen ?? null,
      runsTotal: rw.numTrailsTotal ?? null,
      runsNote:
        rw.numTrailsGroomed != null ? `${rw.numTrailsGroomed} groomed` : null,
      lifts,
      announcement: cleanComment,
      _live: true,
    };
  }

  function parseGrouseJina(md) {
    const grabSnow = (label) => {
      const re = new RegExp(`\\*\\s+${label}[\\s\\S]{0,60}?###\\s*(\\d+(?:\\.\\d+)?)\\s*cm`, "i");
      const m = md.match(re);
      return m ? Number(m[1]) : null;
    };

    const tempM = md.match(/###\s*(-?\d+(?:\.\d+)?)\s*[˚°]C/i);
    const visM = md.match(/([A-Za-z]+)\s+Visibility/i);
    const repM = md.match(/(\d{1,2}:\d{2}\s*(?:AM|PM))\s+Report/i);
    const condM = md.match(/###\s*-?\d+\s*[˚°]F\s*\n+([^\n]+)/i);

    const annSec = md.match(/###\s*Announcements\s*\n+([\s\S]*?)(?:\n\*\s+\[Activities|\n##\s+)/i);
    const announcement = annSec
      ? annSec[1]
          .replace(/^\*\s+\d+\s*$/gm, "")
          .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
          .replace(/\*\*/g, "")
          .split("\n")
          .map((l) => l.trim())
          .join("\n")
          .replace(/\n{3,}/g, "\n\n")
          .trim() || null
      : null;

    const lifts = [];
    const liftsSec = md.match(/##\s*Lift Operations([\s\S]*?)##\s*Run Status/i);
    if (liftsSec) {
      for (const line of liftsSec[1].split("\n")) {
        const m = line.match(/^\*\s+(.+?)\s+(Open|Closed|Standby|On Hold)\s*$/i);
        if (m) {
          lifts.push({
            name: m[1]
              .replace(/\s*High-Speed Quad Chair/i, " Quad")
              .replace(/\s*Quad Chair/i, " Quad")
              .trim(),
            status: m[2].trim(),
            hours: null,
          });
        }
      }
    }

    let runsOpen = null;
    let runsTotal = null;
    const runsSec = md.match(/##\s*Run Status([\s\S]*?)##\s*Terrain Parks/i);
    if (runsSec) {
      const openCount = (runsSec[1].match(/\sOpen\s*$/gm) || []).length;
      const closedCount = (runsSec[1].match(/\sClosed\s*$/gm) || []).length;
      const standbyCount = (runsSec[1].match(/\sStandby\s*$/gm) || []).length;
      if (openCount + closedCount + standbyCount > 0) {
        runsOpen = openCount;
        runsTotal = openCount + closedCount + standbyCount;
      }
    }

    const hours24 = grabSnow("24hrs");
    if (hours24 === null && lifts.length === 0) {
      throw new Error("Grouse markdown parse missed core metrics");
    }

    const liftsOpen = lifts.filter((l) => /^open$/i.test(l.status)).length;
    const skiHoursM = md.match(/\[Ski\/Snowboard\][^\n]*?(\d{1,2}:\d{2}\s*[ap]m\s*-\s*\d{1,2}:\d{2}\s*[ap]m)/i);

    return {
      id: "grouse",
      name: "Grouse Mountain",
      status: liftsOpen > 0 ? "Open" : "Check Resort",
      reportedAt: repM ? `Today ${repM[1]}` : null,
      reportedIso: null,
      sourceUrl: "https://www.grousemountain.com/current_conditions",
      conditions: condM ? condM[1].trim() : null,
      visibility: visM ? visM[1].trim() : null,
      resortTempC: tempM ? Number(tempM[1]) : null,
      snowfallCm: {
        overnight: grabSnow("Overnight"),
        hours12: grabSnow("12hrs"),
        hours24,
        hours48: grabSnow("48hrs"),
        days7: grabSnow("Seven Days"),
        season: grabSnow("Total This Season"),
      },
      snowDepthCm: {
        primary: grabSnow("Depth Peak"),
        primaryLabel: "Peak Depth",
        secondary: grabSnow("Depth Plateau"),
        secondaryLabel: "Plateau Depth",
      },
      secondarySnowNote: skiHoursM ? `Ski/Ride hours: ${skiHoursM[1]}` : null,
      liftsOpen,
      liftsTotal: lifts.length,
      runsOpen,
      runsTotal,
      runsNote: null,
      lifts,
      announcement,
      _live: true,
    };
  }

  function parseSeymourJina(md) {
    const updM = md.match(/Last Updated:\s*([^\n]+)/i);
    const tempM = md.match(/\*\s+(-?\d+(?:\.\d+)?)\s*°C\s+Temperature/i);
    const dayRunsM = md.match(/\*\s+(\d+)\s+Day Runs Open/i);
    const nightRunsM = md.match(/\*\s+(\d+)\s+Night Runs Open/i);
    const visM = md.match(/\|\s*Visibility\s*\|\s*([^|\n]+)\|/i);

    const grabCm = (label) => {
      const re = new RegExp(`\\*\\s+(\\d+(?:\\.\\d+)?)\\s*cm\\s+${label}`, "i");
      const m = md.match(re);
      return m ? Number(m[1]) : null;
    };

    const hours24 = grabCm("24hr Snowfall");
    const summitDepth = grabCm("At The Summit");
    if (hours24 === null && summitDepth === null) {
      throw new Error("Mt Seymour markdown parse missed core metrics");
    }

    // Condition text appears right before Temperature bullet
    const condM = md.match(/Last Updated:[^\n]+\n+\*\s+([A-Za-z][A-Za-z\s/-]{1,35})\s*\n\*\s+-?\d+°C/i);

    // Lifts table
    const lifts = [];
    const liftsBlock = md.match(/Lifts\|([\s\S]*?)Scroll\s*\n+Terrain Parks/i);
    let runsTotal = null;
    if (liftsBlock) {
      const raw = "|" + liftsBlock[1];
      for (const m of raw.matchAll(/\|\s*([^|\n]+?)\s+Run Status\s*\|\s*([^|\n]+?)\s*\|/gi)) {
        const name = m[1].trim();
        const val = m[2].trim();
        const closed = /closed|standby|hold/i.test(val);
        lifts.push({
          name,
          status: closed ? val : "Open",
          hours: closed ? null : val,
        });
      }
      const trailMatches = raw.match(/Status Day:\s*(?:Open|Closed)/gi);
      if (trailMatches?.length) runsTotal = trailMatches.length;
    }

    // Capture the full operational note block between Food & Beverage table and teaser cards
    const noteSec = md.match(
      /(?:Food & Beverage[\s\S]*?\|[^\n]*\|\s*\n+)([\s\S]*?)(?=\n\[!\[Image|\n###\s+\[)/i
    );
    const announcement = noteSec
      ? noteSec[1]
          .replace(/\[([^\]]+)\]\([^)]+\)/g, " $1 ")
          .split("\n")
          .map((l) => l.replace(/[ \t]+/g, " ").trim())
          .join("\n")
          .replace(/\n{3,}/g, "\n\n")
          .trim() || null
      : null;
    const liftsOpen = lifts.filter((l) => /^open$/i.test(l.status)).length;
    const nightRuns = nightRunsM ? Number(nightRunsM[1]) : null;

    return {
      id: "seymour",
      name: "Mt Seymour",
      status: liftsOpen > 0 ? "Open" : "Check Resort",
      reportedAt: updM ? updM[1].trim() : null,
      reportedIso: null,
      sourceUrl: "https://mtseymour.ca/the-mountain/todays-conditions-hours",
      conditions: condM ? condM[1].trim() : null,
      visibility: visM ? visM[1].trim() : null,
      resortTempC: tempM ? Number(tempM[1]) : null,
      snowfallCm: {
        overnight: null,
        hours12: null,
        hours24,
        hours48: grabCm("48hr Snowfall"),
        days7: grabCm("7 Day Snowfall"),
        season: grabCm("This Season"),
      },
      snowDepthCm: {
        primary: summitDepth,
        primaryLabel: "Summit Depth",
        secondary: grabCm("At The Base"),
        secondaryLabel: "Base Depth",
      },
      secondarySnowNote: nightRuns != null ? `Night runs open: ${nightRuns}` : null,
      liftsOpen,
      liftsTotal: lifts.length,
      runsOpen: dayRunsM ? Number(dayRunsM[1]) : null,
      runsTotal,
      runsNote: nightRuns != null ? `${nightRuns} night open` : null,
      lifts,
      announcement,
      _live: true,
    };
  }

  async function tryEdgeFunction(forceFresh = false) {
    if (IS_FILE_PROTOCOL) return false;
    try {
      const qs = forceFresh ? "?fresh=1" : "";
      const res = await fetch(`./api/snow-reports${qs}`, {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(10000),
      });
      const ct = res.headers.get("content-type") || "";
      if (!res.ok || !ct.includes("application/json")) return false;
      const data = await res.json();
      const resorts = data?.resorts || {};
      const ids = Object.keys(resorts);
      if (!ids.length) return false;
      ids.forEach((id) => {
        state.reports[id] = { ...resorts[id], _live: true };
      });
      state.reportsMode = ids.length === RESORTS.length ? "live" : "partial";
      state.reportsFetchedAt = data.fetchedAt || new Date().toISOString();
      return ids.length === RESORTS.length;
    } catch {
      return false;
    }
  }

  async function refreshSnowReportsLive(forceFresh = false) {
    // 1. Prefer same-origin Cloudflare Pages Function (/api/snow-reports) when deployed
    if (await tryEdgeFunction(forceFresh)) return;

    // 2. Fallback: direct CORS-enabled client fetch via r.jina.ai for pure static hosts
    const parsers = {
      cypress: parseCypressJina,
      grouse: parseGrouseJina,
      seymour: parseSeymourJina,
    };

    const results = await Promise.allSettled(
      RESORTS.map(async (r) => {
        const text = await fetchViaJina(r.liveApiUrl);
        return parsers[r.id](text);
      })
    );

    let liveCount = 0;
    results.forEach((res) => {
      if (res.status === "fulfilled" && res.value) {
        state.reports[res.value.id] = res.value;
        liveCount++;
      }
    });

    if (liveCount === RESORTS.length) {
      state.reportsMode = "live";
      state.reportsFetchedAt = new Date().toISOString();
    } else if (liveCount > 0) {
      state.reportsMode = "partial";
      state.reportsFetchedAt = new Date().toISOString();
    } else if (Object.keys(state.reports).length > 0) {
      state.reportsMode = "snapshot";
    } else {
      state.reportsMode = "error";
    }
  }

  /* ============ FREEZING LEVEL INTERPRETATION ============ */
  function freezingAssessment(resort, freezingM) {
    if (freezingM === null || freezingM === undefined) {
      return { label: "Loading…", cls: "fz-snow", pct: 50 };
    }
    // Gauge spans from 0m (sea level) to 1800m so North Shore bands compare visually
    const maxScale = 1800;
    const pct = Math.max(2, Math.min(98, (freezingM / maxScale) * 100));
    // Wet snow typically reaches ~200m below the 0°C freezing level on the Coast Mountains
    const snowLineM = freezingM - 200;
    if (snowLineM <= resort.baseElevM) {
      return { label: "Snow to base ❄️", cls: "fz-snow", pct };
    }
    if (snowLineM <= resort.summitElevM) {
      return { label: "Snow mid-to-top", cls: "fz-mix", pct };
    }
    return { label: "Above summit", cls: "fz-rain", pct };
  }

  /* ============ INLINE SVG 24H FORECAST CHART ============ */
  function buildHourlyChartSvg(resort, weather) {
    const hours = weather?.next24 || [];
    if (!hours.length) return `<div class="loading-note">Hourly forecast unavailable</div>`;

    const W = 540;
    const H = 132;
    const padL = 32;
    const padR = 10;
    const padT = 18;
    const padB = 22;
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

    // 0°C reference line
    const zeroY = yForTemp(0);

    let bars = "";
    let labels = "";
    const linePts = [];

    hours.forEach((h, i) => {
      const cx = xFor(i);
      // Snow bar (cm)
      if ((h.snowCm || 0) > 0.05) {
        const bh = Math.max(3, (h.snowCm / maxSnow) * (plotH * 0.72));
        bars += `<rect x="${(cx - barW / 2).toFixed(1)}" y="${(padT + plotH - bh).toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" rx="2.5" fill="#0ea5e9" opacity="0.72"><title>${h.hour}:00 — Snow ${fmtSnow(h.snowCm, 1)}, Temp ${fmtTemp(h.tempC)}, FZ ${fmtElev(h.freezingM)}</title></rect>`;
      } else if ((h.rainMm || 0) > 0.05) {
        const bh = Math.max(3, (h.rainMm / maxRain) * (plotH * 0.55));
        bars += `<rect x="${(cx - barW / 2).toFixed(1)}" y="${(padT + plotH - bh).toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" rx="2.5" fill="#64748b" opacity="0.45"><title>${h.hour}:00 — Rain ${h.rainMm.toFixed(1)} mm, Temp ${fmtTemp(h.tempC)}, FZ ${fmtElev(h.freezingM)}</title></rect>`;
      }

      if (h.tempC != null) {
        linePts.push(`${cx.toFixed(1)},${yForTemp(h.tempC).toFixed(1)}`);
      }

      if (i % 4 === 0) {
        const hrNum = Number(h.hour);
        const hrTxt =
          hrNum === 0 ? "12a" : hrNum === 12 ? "12p" : hrNum > 12 ? `${hrNum - 12}p` : `${hrNum}a`;
        labels += `<text x="${cx.toFixed(1)}" y="${H - 5}" text-anchor="middle" font-size="9.5" fill="#64748b" font-family="JetBrains Mono, monospace">${hrTxt}</text>`;
      }
    });

    const zeroLine =
      zeroY >= padT && zeroY <= padT + plotH
        ? `<line x1="${padL}" y1="${zeroY.toFixed(1)}" x2="${W - padR}" y2="${zeroY.toFixed(1)}" stroke="#94a3b8" stroke-dasharray="3 3" stroke-width="1"/>
           <text x="${padL - 4}" y="${(zeroY + 3).toFixed(1)}" text-anchor="end" font-size="9" fill="#475569" font-family="JetBrains Mono, monospace">${state.unit === "imperial" ? "32°" : "0°"}</text>`
        : "";

    const topTempLabel = fmtTempShort(maxT);
    const botTempLabel = fmtTempShort(minT);

    return `
      <svg class="chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Next 24 hours snowfall and summit temperature forecast for ${esc(resort.name)}">
        <line x1="${padL}" y1="${padT}" x2="${W - padR}" y2="${padT}" stroke="#e2e8f0" stroke-width="1"/>
        <line x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}" stroke="#cbd5e1" stroke-width="1"/>
        <text x="${padL - 4}" y="${padT + 4}" text-anchor="end" font-size="8.5" fill="#94a3b8" font-family="JetBrains Mono, monospace">${topTempLabel}</text>
        <text x="${padL - 4}" y="${padT + plotH}" text-anchor="end" font-size="8.5" fill="#94a3b8" font-family="JetBrains Mono, monospace">${botTempLabel}</text>
        ${zeroLine}
        ${bars}
        ${
          linePts.length > 1
            ? `<polyline fill="none" stroke="#0f1d2e" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" points="${linePts.join(" ")}"/>`
            : ""
        }
        ${labels}
      </svg>
    `;
  }

  function buildVisCloudChartSvg(name, weather) {
    const hours = weather?.next24 || [];
    if (!hours.length) return "";

    const W = 540;
    const H = 96;
    const padL = 36;
    const padR = 10;
    const padT = 12;
    const padB = 20;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const visCapM = 20000; // Cap visual scale at 20 km so 0–5 km fog dips stand out

    const xFor = (i) => padL + ((i + 0.5) / hours.length) * plotW;
    const yForVis = (v) =>
      padT + (1 - Math.min(visCapM, Math.max(0, v)) / visCapM) * plotH;
    const barW = Math.max(6, plotW / hours.length - 4);

    let bars = "";
    let labels = "";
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
      if (h.visM != null) {
        visPts.push(`${cx.toFixed(1)},${yForVis(h.visM).toFixed(1)}`);
      }
      if (i % 4 === 0) {
        const hrNum = Number(h.hour);
        const hrTxt =
          hrNum === 0 ? "12a" : hrNum === 12 ? "12p" : hrNum > 12 ? `${hrNum - 12}p` : `${hrNum}a`;
        labels += `<text x="${cx.toFixed(1)}" y="${H - 4}" text-anchor="middle" font-size="9" fill="#64748b" font-family="JetBrains Mono, monospace">${hrTxt}</text>`;
      }
    });

    const topLbl = state.unit === "imperial" ? "12mi+" : "20km+";
    const midLbl = state.unit === "imperial" ? "6mi" : "10km";

    return `
      <svg class="chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Next 24 hours visibility and low cloud cover for ${esc(name)}">
        <line x1="${padL}" y1="${padT}" x2="${W - padR}" y2="${padT}" stroke="#e2e8f0" stroke-width="1"/>
        <line x1="${padL}" y1="${(padT + plotH / 2).toFixed(1)}" x2="${W - padR}" y2="${(padT + plotH / 2).toFixed(1)}" stroke="#e2e8f0" stroke-dasharray="3 3" stroke-width="1"/>
        <line x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}" stroke="#cbd5e1" stroke-width="1"/>
        <text x="${padL - 4}" y="${padT + 4}" text-anchor="end" font-size="8" fill="#94a3b8" font-family="JetBrains Mono, monospace">${topLbl}</text>
        <text x="${padL - 4}" y="${(padT + plotH / 2 + 3).toFixed(1)}" text-anchor="end" font-size="8" fill="#94a3b8" font-family="JetBrains Mono, monospace">${midLbl}</text>
        <text x="${padL - 4}" y="${padT + plotH}" text-anchor="end" font-size="8" fill="#94a3b8" font-family="JetBrains Mono, monospace">0</text>
        ${bars}
        ${
          visPts.length > 1
            ? `<polyline fill="none" stroke="#0284c7" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" points="${visPts.join(" ")}"/>`
            : ""
        }
        ${labels}
      </svg>
    `;
  }

  function renderNorthShoreSkyCard() {
    const el = document.getElementById("ns-sky-card");
    if (!el) return;
    const wxList = RESORTS.map((r) => ({ resort: r, wx: state.weather[r.id] })).filter(
      (x) => x.wx
    );
    if (!wxList.length) {
      el.classList.add("hidden");
      return;
    }

    const avgInt = (vals) => {
      const nums = vals.filter((v) => v != null && !Number.isNaN(v));
      return nums.length ? Math.round(nums.reduce((a, b) => a + b, 0) / nums.length) : null;
    };

    const avgTotal = avgInt(wxList.map((x) => x.wx.current.cloudCover));
    const avgLow = avgInt(wxList.map((x) => x.wx.current.cloudLow));
    const avgMid = avgInt(wxList.map((x) => x.wx.current.cloudMid));
    const avgHigh = avgInt(wxList.map((x) => x.wx.current.cloudHigh));
    const visNums = wxList.map((x) => x.wx.current.visM).filter((v) => v != null);
    const minVisNow = visNums.length ? Math.min(...visNums) : null;

    // Build regional 24h series (avg low cloud & worst-case min visibility across the 3 peaks)
    const hoursLen = Math.min(...wxList.map((x) => x.wx.next24.length));
    const regionalNext24 = [];
    for (let i = 0; i < hoursLen; i++) {
      const visAtI = wxList.map((x) => x.wx.next24[i]?.visM).filter((v) => v != null);
      regionalNext24.push({
        hour: wxList[0].wx.next24[i].hour,
        visM: visAtI.length ? Math.min(...visAtI) : null,
        cloudLow: avgInt(wxList.map((x) => x.wx.next24[i]?.cloudLow)),
        cloudTotal: avgInt(wxList.map((x) => x.wx.next24[i]?.cloudTotal)),
      });
    }

    const visVals24 = regionalNext24.map((h) => h.visM).filter((v) => v != null);
    const visRange = visVals24.length
      ? `${fmtVis(Math.min(...visVals24))} – ${fmtVis(Math.max(...visVals24))}`
      : "—";

    const sky = skySummary(minVisNow, avgTotal, avgLow);
    const layers = [
      {
        name: "Low",
        sub: "< 3 km · Slope level",
        pct: avgLow,
        cls: (avgLow ?? 0) >= 70 ? "is-low-heavy" : "is-low-mid",
      },
      { name: "Mid", sub: "3–8 km deck", pct: avgMid, cls: "" },
      { name: "High", sub: "> 8 km cirrus", pct: avgHigh, cls: "" },
    ];

    const perResortChips = wxList
      .map(({ resort, wx }) => {
        const shortName = resort.name.replace(" Mountain", "");
        const lowStr = wx.current.cloudLow != null ? `${wx.current.cloudLow}% low` : "—";
        return `<span class="ns-sky-chip"><strong>${esc(shortName)}</strong><span class="mono">${fmtVis(wx.current.visM)} · ${lowStr}</span></span>`;
      })
      .join("");

    el.classList.remove("hidden");
    el.innerHTML = `
      <div class="panel-head" style="margin-bottom:0">
        <h3 class="panel-title">North Shore Visibility &amp; Cloud Cover (${avgTotal != null ? `${avgTotal}% total` : "—"})</h3>
        <span class="sky-pill ${sky.cls}">${sky.label}</span>
      </div>

      <div class="ns-sky-body">
        <div class="ns-sky-left">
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
          <div class="ns-sky-resorts">${perResortChips}</div>
        </div>

        <div class="ns-sky-right">
          <div class="chart-head" style="margin-bottom:4px">
            <span class="chart-title" style="font-size:0.74rem">Next 24h Ridge Visibility &amp; Low Cloud</span>
            <div class="chart-legend">
              <span class="lg-item"><span class="lg-swatch" style="background:#0284c7;height:2px"></span>Min Vis</span>
              <span class="lg-item"><span class="lg-swatch" style="background:#f59e0b;opacity:0.65"></span>Avg Low Cloud</span>
              <span class="mono">Vis: ${visRange}</span>
            </div>
          </div>
          ${buildVisCloudChartSvg("North Shore Mountains", { next24: regionalNext24 })}
        </div>
      </div>
    `;
  }

  /* ============ RENDERING ============ */
  function renderStatusPills() {
    const wp = document.getElementById("pill-weather");
    const rp = document.getElementById("pill-reports");
    const fu = document.getElementById("footer-updated");

    if (state.weatherMode === "live") {
      wp.innerHTML = `<span class="dot dot-live"></span><span>Open-Meteo Live</span>`;
    } else if (state.weatherMode === "error") {
      wp.innerHTML = `<span class="dot dot-error"></span><span>Open-Meteo Offline</span>`;
    } else {
      wp.innerHTML = `<span class="dot dot-loading"></span><span>Open-Meteo…</span>`;
    }

    if (state.reportsMode === "live") {
      rp.innerHTML = `<span class="dot dot-live"></span><span>Reports Live</span>`;
    } else if (state.reportsMode === "partial") {
      rp.innerHTML = `<span class="dot dot-live"></span><span>Reports Live (Mixed)</span>`;
    } else if (state.reportsMode === "snapshot") {
      rp.innerHTML = `<span class="dot dot-cached"></span><span>Reports Snapshot</span>`;
    } else if (state.reportsMode === "error") {
      rp.innerHTML = `<span class="dot dot-error"></span><span>Reports Unavailable</span>`;
    } else {
      rp.innerHTML = `<span class="dot dot-loading"></span><span>Reports…</span>`;
    }

    const parts = [];
    if (state.weatherFetchedAt) {
      parts.push(`Weather: ${formatLocalClock(state.weatherFetchedAt)}`);
    }
    if (state.reportsFetchedAt) {
      const label = state.reportsMode === "snapshot" ? "Reports snapshot" : "Reports";
      parts.push(`${label}: ${formatLocalClock(state.reportsFetchedAt)}`);
    }
    fu.textContent = parts.length ? parts.join("  ·  ") : "Fetching live data…";
  }

  function statusBadgeClass(status) {
    if (!status) return "badge-neutral";
    if (/open/i.test(status)) return "badge-open";
    if (/closed/i.test(status)) return "badge-closed";
    if (/standby|hold|limited/i.test(status)) return "badge-standby";
    return "badge-neutral";
  }

  function renderCompareStrip() {
    const el = document.getElementById("compare-grid");
    el.innerHTML = RESORTS.map((r) => {
      const rep = state.reports[r.id];
      const wx = state.weather[r.id];
      const fz = freezingAssessment(r, wx?.current?.freezingM);
      const liftsTxt =
        rep && rep.liftsTotal ? `${rep.liftsOpen ?? 0}/${rep.liftsTotal}` : "—";
      const depthTxt = rep?.snowDepthCm?.primary != null ? fmtSnow(rep.snowDepthCm.primary) : "—";
      const snow24Txt = rep?.snowfallCm?.hours24 != null ? fmtSnow(rep.snowfallCm.hours24) : "—";
      const summitTempTxt = wx ? fmtTemp(wx.current.summitTempC) : "—";
      const wxEmoji = wx ? wmoInfo(wx.current.weatherCode)[1] : "";

      return `
        <a class="compare-card" href="#resort-${r.id}">
          <div class="compare-head">
            <div>
              <div class="compare-title">
                <span>${esc(r.name)}</span>
              </div>
              <div class="compare-elev mono">${fmtElev(r.baseElevM)} – ${fmtElev(r.summitElevM)}</div>
            </div>
            <span class="badge ${statusBadgeClass(rep?.status)}">${esc(rep?.status || "Loading")}</span>
          </div>

          <div class="compare-stats">
            <div class="cmp-stat highlight">
              <div class="cmp-stat-label">24h Snow</div>
              <div class="cmp-stat-val mono">${snow24Txt}</div>
            </div>
            <div class="cmp-stat">
              <div class="cmp-stat-label">Depth</div>
              <div class="cmp-stat-val mono">${depthTxt}</div>
            </div>
            <div class="cmp-stat">
              <div class="cmp-stat-label">Lifts</div>
              <div class="cmp-stat-val mono">${liftsTxt}</div>
            </div>
            <div class="cmp-stat">
              <div class="cmp-stat-label">${esc(r.summitElevLabel)}</div>
              <div class="cmp-stat-val mono">${wxEmoji} ${summitTempTxt}</div>
            </div>
          </div>

          <div class="fz-bar-wrap">
            <div class="fz-bar-top">
              <span>Freezing level: <strong class="mono">${wx ? fmtElev(wx.current.freezingM) : "—"}</strong></span>
              <span class="fz-tag ${fz.cls}">${fz.label}</span>
            </div>
            <div class="fz-track" title="Freezing level marker vs 0–1,800 m scale">
              <div class="fz-marker" style="left: ${fz.pct.toFixed(1)}%"></div>
            </div>
          </div>
        </a>
      `;
    }).join("");
  }

  /* Build the static skeleton for the 3 resort sections ONCE so webcam iframes
   * never unmount/flicker when weather/snow telemetry refreshes or units toggle.
   */
  function initResortSections() {
    const stack = document.getElementById("resorts-stack");
    stack.innerHTML = RESORTS.map(
      (r) => `
      <section class="resort-section" id="resort-${r.id}" aria-labelledby="heading-${r.id}">
        <div class="resort-header" id="header-${r.id}"></div>
        <div class="announcement-bar hidden" id="announce-${r.id}"></div>
        <div class="resort-body">
          <div class="webcams-block">
            <div class="panel-head">
              <h3 class="panel-title"><span class="live-dot"></span>Live Webcams</h3>
              <div class="cam-toolbar" id="cam-toolbar-${r.id}"></div>
            </div>
            <div class="cams-grid" id="cams-grid-${r.id}"></div>
          </div>

          <div class="data-split">
            <div class="subpanel" id="report-panel-${r.id}"></div>
            <div class="subpanel" id="weather-panel-${r.id}"></div>
          </div>
        </div>
      </section>
    `
    ).join("");

    RESORTS.forEach((r) => renderResortWebcams(r));
  }

  function buildYoutubeEmbedUrl(cam) {
    if (IS_FILE_PROTOCOL) return cam.url;
    const sep = cam.url.includes("?") ? "&" : "?";
    return `${cam.url}${sep}enablejsapi=1&origin=${encodeURIComponent(location.origin)}`;
  }

  function buildCamCardHtml(cam, resortTag = null, lazy = false) {
    const extHref = cam.externalUrl || cam.url;
    const lazyAttr = lazy ? ' loading="lazy"' : "";
    const failureReason = state.failedCams.get(cam.id);
    const useBackup =
      (cam.type === "youtube" && (IS_FILE_PROTOCOL || Boolean(failureReason))) ||
      (cam.type !== "youtube" && Boolean(failureReason) && Boolean(cam.fallbackSnapshot));

    let media;
    let descText = cam.desc;
    let extraActions = "";

    if (useBackup && cam.fallbackSnapshot) {
      // Dedicated direct live JPEG backup (e.g., Mt Seymour Mystery Peak JPEG)
      const snapSrc = `${cam.fallbackSnapshot}${cam.fallbackSnapshot.includes("?") ? "&" : "?"}t=${state.imageCacheBust}`;
      descText = cam.fallbackLabel || "Backup live camera snapshot (auto-refreshes every 60s)";
      media = `
        <img src="${esc(snapSrc)}" alt="${esc(cam.name)} backup snapshot"${lazyAttr} data-live-img="${esc(cam.fallbackSnapshot)}" />
        <span class="cam-backup-badge">${IS_FILE_PROTOCOL ? "Backup Snapshot (file://)" : `Backup Snapshot (${esc(failureReason || "stream offline")})`}</span>
      `;
      extraActions = `<button type="button" class="cam-mini-btn" data-reload-img="${esc(cam.fallbackSnapshot)}">Reload</button>`;
      if (!IS_FILE_PROTOCOL) {
        extraActions += `<button type="button" class="cam-mini-btn" data-retry-cam="${esc(cam.id)}">Retry Live</button>`;
      }
    } else if (useBackup && cam.youtubeId) {
      // YouTube live preview thumbnail backup + direct Watch Live link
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
      const iframeSrc = cam.type === "youtube" ? buildYoutubeEmbedUrl(cam) : cam.url;
      if (lazy) {
        media = `<iframe data-src="${esc(iframeSrc)}" title="${esc(cam.name)}" data-yt-cam="${cam.type === "youtube" ? esc(cam.id) : ""}" allowfullscreen allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen" referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
      } else {
        media = `<iframe src="${esc(iframeSrc)}" title="${esc(cam.name)}" data-yt-cam="${cam.type === "youtube" ? esc(cam.id) : ""}" allowfullscreen allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen" referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
      }
    }

    return `
      <div class="cam-card" data-cam-id="${esc(cam.id)}">
        <div class="cam-frame">${media}</div>
        <div class="cam-caption">
          <div>
            <div class="cam-name">
              ${resortTag ? `<span class="wall-resort-tag">${esc(resortTag)}</span>` : ""}
              ${esc(cam.name)}
            </div>
            <div class="cam-desc">${esc(descText)}</div>
          </div>
          <div class="cam-actions">
            ${extraActions}
            <a class="cam-mini-btn" href="${esc(extHref)}" target="_blank" rel="noopener">Open ↗</a>
          </div>
        </div>
      </div>
    `;
  }

  const lazyIframeObserver =
    typeof IntersectionObserver !== "undefined"
      ? new IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              if (!entry.isIntersecting) continue;
              const iframe = entry.target;
              const deferredSrc = iframe.dataset.src;
              if (deferredSrc) {
                iframe.src = deferredSrc;
                delete iframe.dataset.src;
              }
              lazyIframeObserver.unobserve(iframe);
            }
          },
          { rootMargin: "350px 0px" }
        )
      : null;

  function wireYoutubeIframes(container) {
    if (!container) return;
    container.querySelectorAll("iframe[data-src]").forEach((iframe) => {
      if (lazyIframeObserver) {
        lazyIframeObserver.observe(iframe);
      } else {
        iframe.src = iframe.dataset.src;
        delete iframe.dataset.src;
      }
    });
    if (IS_FILE_PROTOCOL) return;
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
        if (!iframe.getAttribute("src")) return;
        sendHandshake();
        setTimeout(sendHandshake, 800);
      });
    });
  }

  function failOverCam(camId, reason) {
    if (state.failedCams.get(camId) === reason) return;
    state.failedCams.set(camId, reason);
    const found = findCamById(camId);
    if (!found) return;
    // Update the specific camera card(s) in-place so sibling live streams never flicker
    document.querySelectorAll(`.cam-card[data-cam-id="${camId}"]`).forEach((card) => {
      const inWall = Boolean(card.closest("#cams-wall-grid"));
      const tag = inWall ? found.resort.name.replace(" Mountain", "") : null;
      const wrapper = document.createElement("div");
      wrapper.innerHTML = buildCamCardHtml(found.cam, tag, inWall).trim();
      card.replaceWith(wrapper.firstElementChild);
    });
  }

  function retryCam(camId) {
    state.failedCams.delete(camId);
    const found = findCamById(camId);
    if (!found) return;
    document.querySelectorAll(`.cam-card[data-cam-id="${camId}"]`).forEach((card) => {
      const inWall = Boolean(card.closest("#cams-wall-grid"));
      const tag = inWall ? found.resort.name.replace(" Mountain", "") : null;
      const wrapper = document.createElement("div");
      wrapper.innerHTML = buildCamCardHtml(found.cam, tag, inWall).trim();
      const next = wrapper.firstElementChild;
      card.replaceWith(next);
      wireYoutubeIframes(next);
    });
  }

  // Listen for YouTube IFrame API postMessage errors (Error 100/101/150/153, etc.)
  window.addEventListener("message", (event) => {
    if (IS_FILE_PROTOCOL) return;
    if (!String(event.origin || "").includes("youtube.com")) return;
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
      payload.event === "onError"
        ? payload.info
        : payload.info?.videoData?.errorCode;

    // Match the iframe whose contentWindow sent this error
    const iframe = [...document.querySelectorAll("iframe[data-yt-cam]")].find(
      (f) => f.contentWindow === event.source
    );
    const camId = iframe?.dataset?.ytCam;
    if (camId) {
      failOverCam(camId, `YouTube error ${code}`);
    }
  });

  // Also check direct YouTube streams via CORS-enabled oEmbed to catch removed/offline streams fast
  async function checkDirectYoutubeHealth() {
    if (IS_FILE_PROTOCOL) return;
    const directYtCams = RESORTS.flatMap((r) => r.cams).filter(
      (c) => c.type === "youtube" && c.url.includes("youtube.com/embed/") && c.youtubeId
    );
    await Promise.allSettled(
      directYtCams.map(async (cam) => {
        try {
          const res = await fetch(
            `https://www.youtube.com/oembed?url=${encodeURIComponent(
              `https://www.youtube.com/watch?v=${cam.youtubeId}`
            )}&format=json`,
            { signal: AbortSignal.timeout(8000) }
          );
          if (res.status === 401 || res.status === 403 || res.status === 404) {
            failOverCam(cam.id, `stream offline (${res.status})`);
          }
        } catch {
          // Network hiccup — leave iframe alone so YouTube player handles it directly
        }
      })
    );
  }

  function renderResortWebcams(resort) {
    const toolbar = document.getElementById(`cam-toolbar-${resort.id}`);
    const grid = document.getElementById(`cams-grid-${resort.id}`);
    const showAll = state.showAllCams[resort.id];
    const activeIds = showAll ? resort.cams.map((c) => c.id) : state.activeCams[resort.id];

    const showAllBtn =
      resort.cams.length > 2
        ? `<button type="button" class="chip chip-outline ${showAll ? "active" : ""}" data-resort="${resort.id}" data-toggle-all="1">${showAll ? "Default 2 Cams" : `Show All (${resort.cams.length})`}</button>`
        : "";

    toolbar.innerHTML =
      resort.cams
        .map((c) => {
          const isActive = activeIds.includes(c.id);
          return `<button type="button" class="chip ${isActive && !showAll ? "active" : ""}" data-resort="${resort.id}" data-cam="${c.id}">${esc(c.name)}</button>`;
        })
        .join("") + showAllBtn;

    const visibleCams = resort.cams.filter((c) => activeIds.includes(c.id));
    const isBelowFold = resort.id !== "cypress";
    grid.className = `cams-grid ${visibleCams.length === 1 ? "single" : visibleCams.length >= 3 ? "many" : ""}`;
    grid.innerHTML = visibleCams.map((c) => buildCamCardHtml(c, null, isBelowFold)).join("");
    wireYoutubeIframes(grid);
  }

  function renderAllCamsWall() {
    const wallGrid = document.getElementById("cams-wall-grid");
    const items = [];
    for (const r of RESORTS) {
      if (state.wallFilter !== "all" && state.wallFilter !== r.id) continue;
      for (const c of r.cams) {
        items.push({ resort: r, cam: c });
      }
    }
    wallGrid.innerHTML = items
      .map(({ resort, cam }) =>
        buildCamCardHtml(cam, resort.name.replace(" Mountain", ""), true)
      )
      .join("");
    wireYoutubeIframes(wallGrid);
  }

  function updateWallFilterCounts() {
    const counts = {
      all: RESORTS.reduce((s, r) => s + r.cams.length, 0),
      cypress: RESORTS.find((r) => r.id === "cypress").cams.length,
      grouse: RESORTS.find((r) => r.id === "grouse").cams.length,
      seymour: RESORTS.find((r) => r.id === "seymour").cams.length,
    };
    const labels = {
      all: "All",
      cypress: "Cypress",
      grouse: "Grouse",
      seymour: "Mt Seymour",
    };
    document.querySelectorAll("[data-wall-filter]").forEach((btn) => {
      const key = btn.dataset.wallFilter;
      btn.textContent = `${labels[key]} (${counts[key]})`;
    });
  }

  function renderResortTelemetry(resort) {
    const rep = state.reports[resort.id];
    const wx = state.weather[resort.id];

    // 1. Header
    const header = document.getElementById(`header-${resort.id}`);
    header.innerHTML = `
      <div class="resort-title-group">
        <div class="resort-title-row">
          <h2 id="heading-${resort.id}">${esc(resort.name)}</h2>
          <span class="badge ${statusBadgeClass(rep?.status)}">${esc(rep?.status || "Loading")}</span>
        </div>
        <div class="resort-submeta">
          <span>${esc(resort.area)}</span>
          <span>·</span>
          <span class="mono">${esc(resort.baseElevLabel)} ${fmtElev(resort.baseElevM)} → ${esc(resort.summitElevLabel)} ${fmtElev(resort.summitElevM)}</span>
          ${
            rep?.reportedAt
              ? `<span>·</span><span>Reported ${esc(rep.reportedAt)}</span>`
              : ""
          }
        </div>
      </div>
      <div class="resort-links">
        <a class="link-btn" href="${esc(resort.reportUrl)}" target="_blank" rel="noopener">Official Snow Report ↗</a>
        <a class="link-btn" href="${esc(resort.camsUrl)}" target="_blank" rel="noopener">Official Webcams ↗</a>
      </div>
    `;

    // 2. Announcement bar
    const annEl = document.getElementById(`announce-${resort.id}`);
    if (rep?.announcement) {
      annEl.classList.remove("hidden");
      annEl.innerHTML = `<span class="announcement-label">Condition Report</span><div class="announcement-text">${esc(rep.announcement)}</div>`;
    } else {
      annEl.classList.add("hidden");
      annEl.innerHTML = "";
    }

    // 3. Snow Report panel
    const repEl = document.getElementById(`report-panel-${resort.id}`);
    if (!rep) {
      repEl.innerHTML = `
        <div class="panel-head"><h3 class="panel-title">Official Snow Report</h3></div>
        <div class="loading-note">Loading snow report…</div>
      `;
    } else {
      const sf = rep.snowfallCm || {};
      const sd = rep.snowDepthCm || {};
      const secondaryDepthSub =
        sd.secondary != null && sd.secondaryLabel
          ? `${sd.secondaryLabel}: ${fmtSnow(sd.secondary)}`
          : rep.secondarySnowNote || "";

      const extraSub24 =
        sf.overnight != null
          ? `Overnight: ${fmtSnow(sf.overnight)}`
          : sf.hours12 != null
          ? `12h: ${fmtSnow(sf.hours12)}`
          : "";

      const liftsHtml = (rep.lifts || [])
        .map((l) => {
          const cls = /^open$/i.test(l.status)
            ? "lift-open"
            : /standby|hold/i.test(l.status)
            ? "lift-standby"
            : "lift-closed";
          return `
            <span class="lift-chip ${cls}" title="${esc(l.status)}">
              <span class="lift-dot"></span>
              <span>${esc(l.name)}</span>
              ${l.hours ? `<span class="lift-hours mono">${esc(l.hours)}</span>` : `<span class="lift-hours">${esc(l.status)}</span>`}
            </span>
          `;
        })
        .join("");

      repEl.innerHTML = `
        <div class="panel-head" style="margin-bottom: 0">
          <h3 class="panel-title">Official Snow Report</h3>
          <span class="muted mono" style="font-size:0.72rem">${rep._live ? "Live feed" : "Snapshot"}</span>
        </div>

        <div class="snow-kpis">
          <div class="kpi-box primary">
            <div class="kpi-label">24hr Snow</div>
            <div class="kpi-value mono">${fmtSnow(sf.hours24)}</div>
            ${extraSub24 ? `<div class="kpi-sub mono">${esc(extraSub24)}</div>` : ""}
          </div>
          <div class="kpi-box">
            <div class="kpi-label">48hr Snow</div>
            <div class="kpi-value mono">${fmtSnow(sf.hours48)}</div>
            ${sf.days7 != null ? `<div class="kpi-sub mono">7-Day: ${fmtSnow(sf.days7)}</div>` : ""}
          </div>
          <div class="kpi-box">
            <div class="kpi-label">${esc(sd.primaryLabel || "Base Depth")}</div>
            <div class="kpi-value mono">${fmtSnow(sd.primary)}</div>
            ${secondaryDepthSub ? `<div class="kpi-sub mono">${esc(secondaryDepthSub)}</div>` : ""}
          </div>
          <div class="kpi-box">
            <div class="kpi-label">Season Total</div>
            <div class="kpi-value mono">${fmtSnow(sf.season)}</div>
          </div>
          <div class="kpi-box">
            <div class="kpi-label">Lifts Open</div>
            <div class="kpi-value mono">${rep.liftsTotal ? `${rep.liftsOpen ?? 0}/${rep.liftsTotal}` : "—"}</div>
          </div>
          <div class="kpi-box">
            <div class="kpi-label">Runs Open</div>
            <div class="kpi-value mono">${rep.runsOpen != null ? (rep.runsTotal ? `${rep.runsOpen}/${rep.runsTotal}` : rep.runsOpen) : "—"}</div>
            ${rep.runsNote ? `<div class="kpi-sub">${esc(rep.runsNote)}</div>` : ""}
          </div>
        </div>

        <div class="ops-row">
          ${
            rep.conditions
              ? `<div class="ops-item"><span class="ops-label">Surface/Sky</span><span class="ops-val">${esc(rep.conditions)}</span></div>`
              : ""
          }
          ${
            rep.visibility
              ? `<div class="ops-item"><span class="ops-label">Visibility</span><span class="ops-val">${esc(rep.visibility)}</span></div>`
              : ""
          }
          ${
            rep.resortTempC != null
              ? `<div class="ops-item"><span class="ops-label">Resort Gauge</span><span class="ops-val mono">${fmtTemp(rep.resortTempC)}</span></div>`
              : ""
          }
          ${
            rep.secondarySnowNote && !(sd.secondary == null && secondaryDepthSub)
              ? `<div class="ops-item"><span class="ops-label">Note</span><span class="ops-val">${esc(rep.secondarySnowNote)}</span></div>`
              : ""
          }
        </div>

        ${
          liftsHtml
            ? `<div>
                 <div class="kpi-label" style="margin-bottom:6px">Lift Status</div>
                 <div class="lifts-list">${liftsHtml}</div>
               </div>`
            : ""
        }
      `;
    }

    // 4. Open-Meteo Weather Panel
    const wxEl = document.getElementById(`weather-panel-${resort.id}`);
    if (!wx) {
      wxEl.innerHTML = `
        <div class="panel-head"><h3 class="panel-title">Open-Meteo Mountain Weather</h3></div>
        <div class="loading-note">${
          state.weatherMode === "error"
            ? "Could not reach Open-Meteo API. Click Refresh to retry."
            : "Fetching live mountain forecast from Open-Meteo…"
        }</div>
      `;
    } else {
      const c = wx.current;
      const [wDesc, wEmoji] = wmoInfo(c.weatherCode);
      const fz = freezingAssessment(resort, c.freezingM);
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
        <div class="panel-head" style="margin-bottom: 0">
          <h3 class="panel-title">Open-Meteo Mountain Weather</h3>
          <span class="fz-tag ${fz.cls}">${fz.label}</span>
        </div>

        <div class="weather-current">
          <div class="weather-hero">
            <div class="weather-icon" aria-hidden="true">${wEmoji}</div>
            <div>
              <div class="weather-temp-main mono">${fmtTemp(c.summitTempC)}</div>
              <div class="weather-cond">${esc(wDesc)} · ${esc(resort.summitElevLabel)} (${fmtElev(resort.summitElevM)})</div>
            </div>
          </div>

          <div class="weather-meta-grid">
            <div class="w-meta">
              <span>${esc(resort.baseElevLabel)} (${fmtElev(resort.baseElevM)})</span>
              <span class="mono">${fmtTemp(c.baseTempC)}</span>
            </div>
            <div class="w-meta">
              <span>Feels Like</span>
              <span class="mono">${fmtTemp(c.summitFeelsC)}</span>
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

        <div class="chart-card">
          <div class="chart-head">
            <span class="chart-title">Next 24h Summit Snowfall &amp; Temp</span>
            <div class="chart-legend">
              <span class="lg-item"><span class="lg-swatch" style="background:#0ea5e9"></span>Snow</span>
              <span class="lg-item"><span class="lg-swatch" style="background:#64748b"></span>Rain</span>
              <span class="lg-item"><span class="lg-swatch" style="background:#0f1d2e;height:2px"></span>Temp</span>
              <span class="mono">FZ: ${fzRange}</span>
            </div>
          </div>
          ${buildHourlyChartSvg(resort, wx)}
        </div>

        <div>
          <div class="kpi-label" style="margin-bottom:6px">7-Day Summit Forecast</div>
          <div class="forecast-7d">${daysHtml}</div>
        </div>
      `;
    }
  }

  function renderAllTelemetry() {
    renderStatusPills();
    renderCompareStrip();
    renderNorthShoreSkyCard();
    RESORTS.forEach((r) => renderResortTelemetry(r));
  }

  function refreshLiveImages() {
    state.imageCacheBust = Date.now();
    document.querySelectorAll("img[data-live-img]").forEach((img) => {
      const baseUrl = img.dataset.liveImg;
      img.src = `${baseUrl}${baseUrl.includes("?") ? "&" : "?"}t=${state.imageCacheBust}`;
    });
  }

  /* ============ EVENTS ============ */
  function bindEvents() {
    // Unit toggle
    document.querySelectorAll("[data-unit]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const unit = btn.dataset.unit;
        if (unit === state.unit) return;
        state.unit = unit;
        document
          .querySelectorAll("[data-unit]")
          .forEach((b) => b.classList.toggle("active", b.dataset.unit === unit));
        renderAllTelemetry();
      });
    });

    // View mode toggle (Full View vs All Cams Wall)
    document.querySelectorAll("[data-view]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const view = btn.dataset.view;
        if (view === state.view) return;
        state.view = view;
        document
          .querySelectorAll("[data-view]")
          .forEach((b) => b.classList.toggle("active", b.dataset.view === view));

        const wallSec = document.getElementById("cams-wall-section");
        const stack = document.getElementById("resorts-stack");
        if (view === "cams") {
          wallSec.classList.remove("hidden");
          stack.classList.add("hidden");
          renderAllCamsWall();
        } else {
          wallSec.classList.add("hidden");
          stack.classList.remove("hidden");
        }
      });
    });

    // Wall filter buttons
    document.querySelectorAll("[data-wall-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.wallFilter = btn.dataset.wallFilter;
        document
          .querySelectorAll("[data-wall-filter]")
          .forEach((b) =>
            b.classList.toggle("active", b.dataset.wallFilter === state.wallFilter)
          );
        renderAllCamsWall();
      });
    });

    // Delegated clicks for cam switcher pills, backup retry & manual snapshot reload
    document.addEventListener("click", (e) => {
      const retryBtn = e.target.closest("[data-retry-cam]");
      if (retryBtn) {
        retryCam(retryBtn.dataset.retryCam);
        return;
      }

      const reloadBtn = e.target.closest("[data-reload-img]");
      if (reloadBtn) {
        const url = reloadBtn.dataset.reloadImg;
        const card = reloadBtn.closest(".cam-card");
        const img = card?.querySelector("img[data-live-img]");
        if (img) {
          img.src = `${url}${url.includes("?") ? "&" : "?"}t=${Date.now()}`;
        }
        return;
      }

      const toggleAllBtn = e.target.closest("[data-toggle-all]");
      if (toggleAllBtn) {
        const resortId = toggleAllBtn.dataset.resort;
        const resort = RESORTS.find((r) => r.id === resortId);
        if (!resort) return;
        state.showAllCams[resortId] = !state.showAllCams[resortId];
        renderResortWebcams(resort);
        return;
      }

      const camBtn = e.target.closest("[data-cam]");
      if (camBtn) {
        const resortId = camBtn.dataset.resort;
        const camId = camBtn.dataset.cam;
        const resort = RESORTS.find((r) => r.id === resortId);
        if (!resort) return;

        // Exit showAll mode when selecting an individual camera
        state.showAllCams[resortId] = false;
        const current = state.activeCams[resortId];
        if (current.includes(camId)) {
          // Allow toggling off if more than 1 cam active
          if (current.length > 1) {
            state.activeCams[resortId] = current.filter((id) => id !== camId);
          }
        } else {
          // Keep max 2 cams in default bar (oldest swapped out cleanly)
          state.activeCams[resortId] = [...current.slice(-1), camId];
        }
        renderResortWebcams(resort);
      }
    });

    // Refresh All button
    const refreshBtn = document.getElementById("btn-refresh");
    refreshBtn.addEventListener("click", () => refreshAll(true));
  }

  async function refreshAll(forceFresh = false) {
    const refreshBtn = document.getElementById("btn-refresh");
    refreshBtn.classList.add("spinning");
    refreshBtn.disabled = true;

    refreshLiveImages();

    await Promise.allSettled([
      fetchOpenMeteo().catch((err) => {
        console.warn("Open-Meteo error:", err);
        state.weatherMode = "error";
      }),
      refreshSnowReportsLive(forceFresh).catch((err) => {
        console.warn("Snow reports live refresh error:", err);
      }),
    ]);

    renderAllTelemetry();
    refreshBtn.classList.remove("spinning");
    refreshBtn.disabled = false;
  }

  function renderProtocolBanner() {
    if (!IS_FILE_PROTOCOL) return;
    const banner = document.getElementById("protocol-banner");
    if (!banner) return;
    const serveCmd = "python3 -m http.server 8765";
    banner.classList.remove("hidden");
    banner.innerHTML = `
      <div>
        <strong>Opened via <code>file://</code></strong> — YouTube requires an HTTP Referer for embedded streams (otherwise it shows <em>Error 153</em>). Showing live preview links for YouTube cams; run <code>${serveCmd}</code> in this folder and visit <code>http://localhost:8765</code> for inline YouTube video.
      </div>
      <div class="protocol-banner-actions">
        <button type="button" class="cam-mini-btn" id="btn-copy-serve">Copy Command</button>
        <button type="button" class="cam-mini-btn" id="btn-dismiss-banner" aria-label="Dismiss notice">Dismiss</button>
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

  /* ============ BOOT ============ */
  async function init() {
    renderProtocolBanner();
    updateWallFilterCounts();
    initResortSections();
    bindEvents();

    // 1. Instant initial paint with cached snow reports snapshot
    await loadInitialSnapshot();
    renderAllTelemetry();

    // 2. Fetch live Open-Meteo + live snow reports + YouTube stream health in parallel
    await Promise.allSettled([refreshAll(), checkDirectYoutubeHealth()]);

    // 3. Auto-refresh live snapshot images every 60s, weather every 15 min
    setInterval(refreshLiveImages, 60 * 1000);
    setInterval(() => {
      fetchOpenMeteo()
        .then(renderAllTelemetry)
        .catch(() => {});
    }, 15 * 60 * 1000);
  }

  init();
})();
