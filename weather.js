/* North Shore Detailed Mountain Weather — Multi-Model Open-Meteo Dashboard
 * Inspired by AlpineConditions.com: synchronized multi-day SVG charts with
 * night shading, multi-model overlay, freezing-level bands, 4-layer cloud cover,
 * visibility fog zones, wind direction arrows, and 3-hour tabular summary.
 */

(() => {
  "use strict";

  const LOCATIONS = [
    {
      id: "cypress",
      name: "Cypress Summit",
      shortName: "Cypress (1,440 m)",
      lat: 49.396,
      lon: -123.2045,
      elevM: 1440,
      baseElevM: 915,
    },
    {
      id: "grouse",
      name: "Grouse Peak",
      shortName: "Grouse (1,231 m)",
      lat: 49.3796,
      lon: -123.0818,
      elevM: 1231,
      baseElevM: 866,
    },
    {
      id: "seymour",
      name: "Mt Seymour Summit",
      shortName: "Mt Seymour (1,265 m)",
      lat: 49.3961,
      lon: -122.9444,
      elevM: 1265,
      baseElevM: 935,
    },
    {
      id: "nordic",
      name: "Cypress Nordic Base",
      shortName: "Nordic (900 m)",
      lat: 49.3726,
      lon: -123.1839,
      elevM: 900,
      baseElevM: 900,
    },
  ];

  const MODELS = [
    { id: "gfs_seamless", label: "HRRR / GFS", color: "#0284c7" },
    { id: "gem_seamless", label: "GEM HRDPS (CA)", color: "#059669" },
    { id: "ecmwf_ifs025", label: "ECMWF", color: "#7c3aed" },
    { id: "icon_seamless", label: "ICON", color: "#d97706" },
  ];

  const urlLoc = new URLSearchParams(location.search).get("loc");
  const initialLoc = LOCATIONS.some((l) => l.id === urlLoc) ? urlLoc : "cypress";

  const state = {
    locId: initialLoc,
    days: 4,
    unit: "metric",
    precipMode: "snow", // 'snow' | 'rain' | 'both'
    activeModels: new Set(["gfs_seamless", "gem_seamless"]),
    cache: new Map(), // locId -> parsed 7-day multi-model dataset
    fetchedAt: null,
    status: "loading",
    hoverIdx: null, // index into sliced visible hours
  };

  function currentLoc() {
    return LOCATIONS.find((l) => l.id === state.locId) || LOCATIONS[0];
  }

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function fmtTemp(c, dec = 1) {
    if (c == null || Number.isNaN(c)) return "—";
    if (state.unit === "imperial") return `${((c * 9) / 5 + 32).toFixed(dec === 0 ? 0 : 1)}°F`;
    return `${Number(c).toFixed(dec)}°C`;
  }

  function fmtTempAxis(c) {
    if (state.unit === "imperial") return `${Math.round((c * 9) / 5 + 32)}°`;
    return `${Math.round(c)}°`;
  }

  function fmtElev(m) {
    if (m == null || Number.isNaN(m)) return "—";
    if (state.unit === "imperial") return `${Math.round(m * 3.28084).toLocaleString()} ft`;
    return `${Math.round(m).toLocaleString()} m`;
  }

  function fmtSnow(cm, dec = 1) {
    if (cm == null || Number.isNaN(cm)) return "—";
    if (state.unit === "imperial") return `${(cm / 2.54).toFixed(dec)} in`;
    return `${Number(cm).toFixed(dec)} cm`;
  }

  function fmtRain(mm, dec = 1) {
    if (mm == null || Number.isNaN(mm)) return "—";
    if (state.unit === "imperial") return `${(mm / 25.4).toFixed(2)} in`;
    return `${Number(mm).toFixed(dec)} mm`;
  }

  function fmtWind(kmh) {
    if (kmh == null || Number.isNaN(kmh)) return "—";
    if (state.unit === "imperial") return `${Math.round(kmh * 0.621371)} mph`;
    return `${Math.round(kmh)} km/h`;
  }

  function fmtVis(meters) {
    if (meters == null || Number.isNaN(meters)) return "—";
    if (state.unit === "imperial") {
      const mi = meters / 1609.344;
      if (mi < 0.25) return `${Math.round(meters * 3.28084)} ft`;
      return mi < 10 ? `${mi.toFixed(1)} mi` : `${Math.round(mi)} mi`;
    }
    if (meters < 1000) return `${Math.round(meters)} m`;
    const km = meters / 1000;
    return km < 10 ? `${km.toFixed(1)} km` : `${Math.round(km)} km`;
  }

  function windDir(deg) {
    if (deg == null || Number.isNaN(deg)) return "";
    const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
    return dirs[Math.round((deg % 360) / 45) % 8];
  }

  function fmtHourStamp(iso) {
    if (!iso) return "";
    const [d, t] = iso.split("T");
    const dt = new Date(`${d}T12:00:00`);
    const dayStr = new Intl.DateTimeFormat("en-CA", {
      weekday: "short",
      month: "short",
      day: "numeric",
    }).format(dt);
    const hr = Number((t || "00").slice(0, 2));
    const hrLbl =
      hr === 0 ? "12:00 AM" : hr === 12 ? "12:00 PM" : hr > 12 ? `${hr - 12}:00 PM` : `${hr}:00 AM`;
    return `${dayStr}, ${hrLbl}`;
  }

  function fmtShortDay(dateStr) {
    const dt = new Date(`${dateStr}T12:00:00`);
    return new Intl.DateTimeFormat("en-CA", {
      weekday: "short",
      day: "numeric",
      month: "short",
    }).format(dt);
  }

  function formatLocalClock(iso) {
    try {
      return new Intl.DateTimeFormat("en-CA", {
        timeZone: "America/Vancouver",
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      }).format(new Date(iso));
    } catch {
      return iso || "";
    }
  }

  /* ============ OPEN-METEO MULTI-MODEL FETCH ============ */
  async function fetchLocationWeather(loc, force = false) {
    if (!force && state.cache.has(loc.id)) return state.cache.get(loc.id);

    const params = new URLSearchParams({
      latitude: String(loc.lat),
      longitude: String(loc.lon),
      elevation: String(loc.elevM),
      models: MODELS.map((m) => m.id).join(","),
      hourly: [
        "temperature_2m",
        "apparent_temperature",
        "freezing_level_height",
        "snowfall",
        "rain",
        "cloud_cover",
        "cloud_cover_low",
        "cloud_cover_mid",
        "cloud_cover_high",
        "visibility",
        "wind_speed_10m",
        "wind_gusts_10m",
        "wind_direction_10m",
        "relative_humidity_2m",
        "surface_pressure",
      ].join(","),
      timezone: "America/Vancouver",
      forecast_days: "7",
    });

    const res = await fetch(
      `https://api.open-meteo.com/v1/forecast?${params.toString()}`,
      { signal: AbortSignal.timeout(14000) }
    );
    if (!res.ok) throw new Error(`Open-Meteo HTTP ${res.status}`);
    const data = await res.json();
    const h = data.hourly || {};
    const times = h.time || [];

    // Find current Vancouver hour index so forecast starts "now"
    const nowVan = new Intl.DateTimeFormat("sv-SE", {
      timeZone: "America/Vancouver",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
    })
      .format(new Date())
      .replace(" ", "T");
    let startIdx = times.findIndex((t) => t.startsWith(nowVan));
    if (startIdx < 0) startIdx = 0;

    const parsed = {
      elevation: data.elevation ?? loc.elevM,
      times: times.slice(startIdx),
      series: {},
    };

    for (const key of [
      "temperature_2m",
      "apparent_temperature",
      "freezing_level_height",
      "snowfall",
      "rain",
      "cloud_cover",
      "cloud_cover_low",
      "cloud_cover_mid",
      "cloud_cover_high",
      "visibility",
      "wind_speed_10m",
      "wind_gusts_10m",
      "wind_direction_10m",
      "relative_humidity_2m",
      "surface_pressure",
    ]) {
      parsed.series[key] = {};
      for (const m of MODELS) {
        const arr = h[`${key}_${m.id}`];
        if (Array.isArray(arr)) {
          const sliced = arr.slice(startIdx);
          if (sliced.some((v) => v != null)) {
            parsed.series[key][m.id] = sliced;
          }
        }
      }
    }

    state.cache.set(loc.id, parsed);
    state.fetchedAt = new Date().toISOString();
    state.status = "live";
    return parsed;
  }

  function getSliced(dataset) {
    const count = Math.min(state.days * 24, dataset.times.length);
    const times = dataset.times.slice(0, count);
    const getSeries = (metric, modelId) => {
      const arr = dataset.series[metric]?.[modelId];
      return arr ? arr.slice(0, count) : null;
    };
    const active = MODELS.filter((m) => state.activeModels.has(m.id));
    return { count, times, getSeries, active };
  }

  /* ============ SHARED SVG CHART SCAFFOLDING ============ */
  function buildDayNightBackdrop(times, padL, padT, plotW, plotH) {
    const n = times.length;
    if (!n) return { bg: "", xLabels: "" };
    const stepW = plotW / n;
    let bg = "";
    let xLabels = "";
    const seenDays = new Set();

    for (let i = 0; i < n; i++) {
      const [dateStr, tStr] = times[i].split("T");
      const hr = Number((tStr || "00").slice(0, 2));
      const x = padL + i * stepW;

      // Night shading: 5pm–7am winter North Shore daylight window
      if (hr < 8 || hr >= 17) {
        bg += `<rect x="${x.toFixed(1)}" y="${padT}" width="${(stepW + 0.4).toFixed(1)}" height="${plotH}" fill="#0f1d2e" opacity="0.045"/>`;
      }

      // Midnight day boundary line + day label
      if (hr === 0 && i > 0) {
        bg += `<line x1="${x.toFixed(1)}" y1="${padT}" x2="${x.toFixed(1)}" y2="${padT + plotH}" stroke="#cbd5e1" stroke-width="1" stroke-dasharray="3 3"/>`;
      }
      if (!seenDays.has(dateStr) && (hr === 12 || (i === 0 && hr < 18))) {
        seenDays.add(dateStr);
        const lx = Math.min(padL + plotW - 40, Math.max(padL + 36, x + stepW * 0.5));
        xLabels += `<text x="${lx.toFixed(1)}" y="${padT + plotH + 17}" text-anchor="middle" font-size="11.5" font-weight="600" fill="#475569" font-family="DM Sans, sans-serif">${esc(fmtShortDay(dateStr))}</text>`;
      }
    }
    return { bg, xLabels };
  }

  function makePolyline(vals, xFor, yFor, color, opts = {}) {
    const sw = opts.strokeWidth ?? 2.1;
    const dash = opts.dash ? ` stroke-dasharray="${opts.dash}"` : "";
    const opacity = opts.opacity != null ? ` opacity="${opts.opacity}"` : "";
    // Split into contiguous non-null segments
    const segs = [];
    let cur = [];
    for (let i = 0; i < vals.length; i++) {
      const v = vals[i];
      if (v != null && !Number.isNaN(v)) {
        cur.push(`${xFor(i).toFixed(1)},${yFor(v).toFixed(1)}`);
      } else if (cur.length) {
        segs.push(cur);
        cur = [];
      }
    }
    if (cur.length) segs.push(cur);

    let out = "";
    for (const seg of segs) {
      if (seg.length > 1) {
        out += `<polyline fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"${dash}${opacity} points="${seg.join(" ")}"/>`;
      }
    }
    return out;
  }

  function makeAreaFill(vals, xFor, yFor, baseY, color, opacity = 0.14) {
    const pts = [];
    let firstX = null,
      lastX = null;
    for (let i = 0; i < vals.length; i++) {
      if (vals[i] == null || Number.isNaN(vals[i])) continue;
      const x = xFor(i).toFixed(1);
      if (firstX === null) firstX = x;
      lastX = x;
      pts.push(`${x},${yFor(vals[i]).toFixed(1)}`);
    }
    if (pts.length < 2) return "";
    return `<polygon fill="${color}" opacity="${opacity}" points="${firstX},${baseY.toFixed(1)} ${pts.join(" ")} ${lastX},${baseY.toFixed(1)}"/>`;
  }

  /* ============ INDIVIDUAL CHART BUILDERS ============ */
  function buildTempChart(sliced, loc) {
    const W = 760, H = 200, padL = 48, padR = 14, padT = 14, padB = 26;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const { count, times, getSeries, active } = sliced;

    const allVals = [];
    const linesData = active
      .map((m) => {
        const vals = getSeries("temperature_2m", m.id);
        if (vals) vals.forEach((v) => v != null && allVals.push(v));
        return { m, vals };
      })
      .filter((x) => x.vals);

    const minV = Math.floor(Math.min(-2, ...allVals) - 1);
    const maxV = Math.ceil(Math.max(2, ...allVals) + 1);
    const range = maxV - minV || 1;
    const xFor = (i) => padL + ((i + 0.5) / count) * plotW;
    const yFor = (v) => padT + ((maxV - v) / range) * plotH;

    const { bg, xLabels } = buildDayNightBackdrop(times, padL, padT, plotW, plotH);

    // Y ticks
    const step = range <= 8 ? 2 : range <= 16 ? 3 : 5;
    let yGrid = "";
    for (let v = Math.ceil(minV / step) * step; v <= maxV; v += step) {
      const y = yFor(v);
      const isZero = v === 0;
      yGrid += `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="${isZero ? "#64748b" : "#e2e8f0"}" stroke-width="${isZero ? "1.3" : "1"}"${isZero ? ' stroke-dasharray="4 3"' : ""}/>`;
      yGrid += `<text x="${padL - 6}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="11" fill="${isZero ? "#0f1d2e" : "#64748b"}" font-weight="${isZero ? "700" : "500"}" font-family="JetBrains Mono, monospace">${fmtTempAxis(v)}</text>`;
    }

    const paths = linesData
      .map(({ m, vals }) => makePolyline(vals, xFor, yFor, m.color))
      .join("");

    return {
      chartId: "temp",
      title: `Temperature (${loc.name} · ${fmtElev(loc.elevM)})`,
      sub: "Hourly air temperature with 0°C / 32°F freezing reference",
      svg: `
        <svg viewBox="0 0 ${W} ${H}" data-wx-chart="temp" data-pad-l="${padL}" data-pad-r="${padR}" data-w="${W}" data-count="${count}">
          ${bg}
          ${yGrid}
          ${paths}
          <line class="wx-crosshair hidden" x1="0" y1="${padT}" x2="0" y2="${padT + plotH}" stroke="#0f1d2e" stroke-width="1.2" stroke-dasharray="3 2"/>
          ${xLabels}
        </svg>
      `,
    };
  }

  function buildFreezingLevelChart(sliced, loc) {
    const W = 760, H = 205, padL = 58, padR = 14, padT = 14, padB = 26;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const { count, times, getSeries, active } = sliced;

    // Models that support freezing_level_height (always show GFS if none of active support it)
    let linesData = active
      .map((m) => ({ m, vals: getSeries("freezing_level_height", m.id) }))
      .filter((x) => x.vals);
    if (!linesData.length) {
      const gfs = MODELS[0];
      const vals = getSeries("freezing_level_height", gfs.id);
      if (vals) linesData = [{ m: gfs, vals }];
    }

    const allVals = [0, loc.elevM, loc.baseElevM, 1440];
    linesData.forEach((x) => x.vals.forEach((v) => v != null && allVals.push(v)));
    const minV = 0;
    const maxV = Math.max(1800, Math.ceil(Math.max(...allVals) / 300) * 300);
    const xFor = (i) => padL + ((i + 0.5) / count) * plotW;
    const yFor = (v) => padT + ((maxV - v) / (maxV - minV)) * plotH;

    const { bg, xLabels } = buildDayNightBackdrop(times, padL, padT, plotW, plotH);

    // Elevation gridlines
    const step = maxV <= 2100 ? 300 : 500;
    let yGrid = "";
    for (let v = 0; v <= maxV; v += step) {
      const y = yFor(v);
      yGrid += `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="#e2e8f0" stroke-width="1"/>`;
      yGrid += `<text x="${padL - 6}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="10.5" fill="#64748b" font-family="JetBrains Mono, monospace">${fmtElev(v)}</text>`;
    }

    // Highlight selected location elevation band (base to summit)
    const yTop = yFor(loc.elevM);
    const yBase = yFor(loc.baseElevM);
    let band = "";
    if (loc.elevM > loc.baseElevM) {
      band += `<rect x="${padL}" y="${yTop.toFixed(1)}" width="${plotW}" height="${Math.max(2, yBase - yTop).toFixed(1)}" fill="#0ea5e9" opacity="0.1"/>`;
    }
    band += `<line x1="${padL}" y1="${yTop.toFixed(1)}" x2="${W - padR}" y2="${yTop.toFixed(1)}" stroke="#0369a1" stroke-width="1.3" stroke-dasharray="5 3"/>`;
    band += `<text x="${W - padR - 4}" y="${(yTop - 4).toFixed(1)}" text-anchor="end" font-size="9.5" font-weight="700" fill="#0369a1" font-family="JetBrains Mono, monospace">${esc(loc.name)}: ${fmtElev(loc.elevM)}</text>`;
    if (loc.baseElevM < loc.elevM) {
      band += `<line x1="${padL}" y1="${yBase.toFixed(1)}" x2="${W - padR}" y2="${yBase.toFixed(1)}" stroke="#64748b" stroke-width="1" stroke-dasharray="4 4"/>`;
      band += `<text x="${W - padR - 4}" y="${(yBase + 11).toFixed(1)}" text-anchor="end" font-size="9" fill="#475569" font-family="JetBrains Mono, monospace">Base: ${fmtElev(loc.baseElevM)}</text>`;
    }

    const paths = linesData
      .map(({ m, vals }) => makePolyline(vals, xFor, yFor, m.color))
      .join("");

    return {
      chartId: "freezing",
      title: "Freezing Level Elevation",
      sub: "0°C isotherm altitude vs. mountain elevation band (snow typically falls ~200 m below freezing level)",
      svg: `
        <svg viewBox="0 0 ${W} ${H}" data-wx-chart="freezing" data-pad-l="${padL}" data-pad-r="${padR}" data-w="${W}" data-count="${count}">
          ${bg}
          ${yGrid}
          ${band}
          ${paths}
          <line class="wx-crosshair hidden" x1="0" y1="${padT}" x2="0" y2="${padT + plotH}" stroke="#0f1d2e" stroke-width="1.2" stroke-dasharray="3 2"/>
          ${xLabels}
        </svg>
      `,
    };
  }

  function buildPrecipChart(sliced) {
    const W = 760, H = 210, padL = 54, padR = 64, padT = 16, padB = 26;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const { count, times, getSeries, active } = sliced;

    const metric = state.precipMode === "rain" ? "rain" : "snowfall";
    const fmtUnit = state.precipMode === "rain" ? fmtRain : fmtSnow;
    const barColor = state.precipMode === "rain" ? "#64748b" : "#0ea5e9";

    const modelsData = active
      .map((m) => {
        const vals = getSeries(metric, m.id);
        if (!vals) return null;
        const cum = [];
        let acc = 0;
        for (const v of vals) {
          acc += v || 0;
          cum.push(acc);
        }
        return { m, vals, cum, total: acc };
      })
      .filter(Boolean);

    const primary = modelsData[0];
    const maxInterval = Math.max(
      2,
      ...modelsData.flatMap((d) => d.vals.map((v) => v || 0))
    );
    const maxCum = Math.max(5, ...modelsData.map((d) => d.total));

    const xFor = (i) => padL + ((i + 0.5) / count) * plotW;
    const yForCum = (v) => padT + ((maxCum - v) / maxCum) * plotH;
    const yForInt = (v) => padT + ((maxInterval - v) / maxInterval) * plotH;
    const barW = Math.max(2.5, plotW / count - 2);

    const { bg, xLabels } = buildDayNightBackdrop(times, padL, padT, plotW, plotH);

    let yGrid = "";
    for (let s = 0; s <= 4; s++) {
      const y = padT + (s / 4) * plotH;
      const cumVal = maxCum * (1 - s / 4);
      const intVal = maxInterval * (1 - s / 4);
      yGrid += `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="#e2e8f0" stroke-width="1"/>`;
      yGrid += `<text x="${padL - 6}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="10.5" fill="#475569" font-family="JetBrains Mono, monospace">${fmtUnit(cumVal, cumVal < 10 ? 1 : 0)}</text>`;
      yGrid += `<text x="${W - padR + 6}" y="${(y + 4).toFixed(1)}" text-anchor="start" font-size="10" fill="#94a3b8" font-family="JetBrains Mono, monospace">${fmtUnit(intVal, 1)}/h</text>`;
    }

    // Hourly bars for primary active model (plus secondary rain bars if mode === 'both')
    let bars = "";
    if (primary) {
      for (let i = 0; i < count; i++) {
        const v = primary.vals[i] || 0;
        if (v > 0.05) {
          const y = yForInt(v);
          const bh = Math.max(2, padT + plotH - y);
          bars += `<rect x="${(xFor(i) - barW / 2).toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" rx="1.5" fill="${barColor}" opacity="0.38"/>`;
        }
        if (state.precipMode === "both") {
          const rv = (getSeries("rain", primary.m.id)?.[i] || 0);
          if (rv > 0.05) {
            const y = yForInt(rv);
            const bh = Math.max(2, padT + plotH - y);
            bars += `<rect x="${(xFor(i) - barW / 2).toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" rx="1.5" fill="#64748b" opacity="0.48"/>`;
          }
        }
      }
    }

    const cumLines = modelsData
      .map(({ m, cum }) => makePolyline(cum, xFor, yForCum, m.color, { strokeWidth: 2.2 }))
      .join("");

    const totalsSummary = modelsData
      .map(({ m, total }) => `<span style="color:${m.color};font-weight:700">${m.label}: ${fmtUnit(total, 1)}</span>`)
      .join(" · ");

    return {
      chartId: "precip",
      title: `Precipitation — ${state.days}-Day Accumulation`,
      sub: `Cumulative curves (left axis) & hourly rate bars (right axis) · ${totalsSummary}`,
      controls: `
        <div class="segmented" role="group" aria-label="Precipitation type">
          <button type="button" class="seg-btn ${state.precipMode === "snow" ? "active" : ""}" data-precip="snow">Snow</button>
          <button type="button" class="seg-btn ${state.precipMode === "rain" ? "active" : ""}" data-precip="rain">Rain</button>
          <button type="button" class="seg-btn ${state.precipMode === "both" ? "active" : ""}" data-precip="both">Snow + Rain</button>
        </div>
      `,
      svg: `
        <svg viewBox="0 0 ${W} ${H}" data-wx-chart="precip" data-pad-l="${padL}" data-pad-r="${padR}" data-w="${W}" data-count="${count}">
          ${bg}
          ${yGrid}
          ${bars}
          ${cumLines}
          <line class="wx-crosshair hidden" x1="0" y1="${padT}" x2="0" y2="${padT + plotH}" stroke="#0f1d2e" stroke-width="1.2" stroke-dasharray="3 2"/>
          ${xLabels}
        </svg>
      `,
    };
  }

  function buildCloudCoverBands(sliced) {
    const W = 700, H = 76, padL = 34, padR = 10, padT = 8, padB = 22;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const { count, times, getSeries, active } = sliced;
    const xFor = (i) => padL + ((i + 0.5) / count) * plotW;
    const yFor = (v) => padT + ((100 - Math.max(0, Math.min(100, v))) / 100) * plotH;

    const bands = [
      { key: "cloud_cover", label: "Total", sub: "All decks", fill: "#475569" },
      { key: "cloud_cover_high", label: "High", sub: "> 8 km", fill: "#64748b" },
      { key: "cloud_cover_mid", label: "Mid", sub: "3–8 km", fill: "#0284c7" },
      { key: "cloud_cover_low", label: "Low", sub: "< 3 km", fill: "#d97706" },
    ];

    const bandHtml = bands
      .map((b, idx) => {
        const isLast = idx === bands.length - 1;
        const bh = isLast ? H : H - 12;
        const bPadB = isLast ? padB : 6;
        const bPlotH = bh - padT - bPadB;
        const byFor = (v) => padT + ((100 - Math.max(0, Math.min(100, v))) / 100) * bPlotH;
        const { bg, xLabels } = buildDayNightBackdrop(times, padL, padT, plotW, bPlotH);

        const modelsData = active
          .map((m) => ({ m, vals: getSeries(b.key, m.id) }))
          .filter((x) => x.vals);
        const primary = modelsData[0];

        const area = primary
          ? makeAreaFill(primary.vals, xFor, byFor, padT + bPlotH, b.fill, b.key === "cloud_cover_low" ? 0.2 : 0.12)
          : "";
        const lines = modelsData
          .map(({ m, vals }) => makePolyline(vals, xFor, byFor, m.color, { strokeWidth: 1.8 }))
          .join("");

        return `
          <div class="wx-cloud-band">
            <div class="wx-cloud-band-label">
              <span>${b.label}</span>
              <small>${b.sub}</small>
            </div>
            <div class="wx-svg-wrap">
              <svg viewBox="0 0 ${W} ${bh}" data-wx-chart="cloud-${b.key}" data-pad-l="${padL}" data-pad-r="${padR}" data-w="${W}" data-count="${count}">
                ${bg}
                <line x1="${padL}" y1="${padT}" x2="${W - padR}" y2="${padT}" stroke="#e2e8f0" stroke-width="1"/>
                <line x1="${padL}" y1="${(padT + bPlotH / 2).toFixed(1)}" x2="${W - padR}" y2="${(padT + bPlotH / 2).toFixed(1)}" stroke="#e2e8f0" stroke-dasharray="3 3" stroke-width="1"/>
                <line x1="${padL}" y1="${(padT + bPlotH).toFixed(1)}" x2="${W - padR}" y2="${(padT + bPlotH).toFixed(1)}" stroke="#cbd5e1" stroke-width="1"/>
                <text x="${padL - 5}" y="${padT + 4}" text-anchor="end" font-size="8.5" fill="#94a3b8" font-family="JetBrains Mono, monospace">100</text>
                <text x="${padL - 5}" y="${(padT + bPlotH / 2 + 3).toFixed(1)}" text-anchor="end" font-size="8.5" fill="#94a3b8" font-family="JetBrains Mono, monospace">50</text>
                <text x="${padL - 5}" y="${(padT + bPlotH).toFixed(1)}" text-anchor="end" font-size="8.5" fill="#94a3b8" font-family="JetBrains Mono, monospace">0</text>
                ${area}
                ${lines}
                <line class="wx-crosshair hidden" x1="0" y1="${padT}" x2="0" y2="${padT + bPlotH}" stroke="#0f1d2e" stroke-width="1.2" stroke-dasharray="3 2"/>
                ${isLast ? xLabels : ""}
              </svg>
            </div>
          </div>
        `;
      })
      .join("");

    return {
      chartId: "cloud",
      title: "Cloud Cover by Altitude (%)",
      sub: "Stacked Total, High (>8 km), Mid (3–8 km), and slope-level Low (<3 km) cloud decks",
      customBody: `<div class="wx-cloud-stack">${bandHtml}</div>`,
    };
  }

  function buildVisibilityChart(sliced) {
    const W = 760, H = 190, padL = 56, padR = 14, padT = 14, padB = 26;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const { count, times, getSeries } = sliced;

    const visVals = getSeries("visibility", "gfs_seamless") || [];
    const maxCap = Math.max(20000, Math.min(40000, Math.ceil((Math.max(0, ...visVals.filter((v) => v != null)) || 20000) / 5000) * 5000));
    const xFor = (i) => padL + ((i + 0.5) / count) * plotW;
    const yFor = (v) => padT + ((maxCap - Math.min(maxCap, Math.max(0, v))) / maxCap) * plotH;

    const { bg, xLabels } = buildDayNightBackdrop(times, padL, padT, plotW, plotH);

    let yGrid = "";
    const steps = 4;
    for (let s = 0; s <= steps; s++) {
      const v = (maxCap / steps) * (steps - s);
      const y = yFor(v);
      yGrid += `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="#e2e8f0" stroke-width="1"/>`;
      yGrid += `<text x="${padL - 6}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="10.5" fill="#64748b" font-family="JetBrains Mono, monospace">${fmtVis(v)}</text>`;
    }

    // Fog / whiteout danger zone (< 2 km)
    const fogY = yFor(2000);
    const fogZone = `
      <rect x="${padL}" y="${fogY.toFixed(1)}" width="${plotW}" height="${(padT + plotH - fogY).toFixed(1)}" fill="#f59e0b" opacity="0.16"/>
      <line x1="${padL}" y1="${fogY.toFixed(1)}" x2="${W - padR}" y2="${fogY.toFixed(1)}" stroke="#d97706" stroke-width="1" stroke-dasharray="4 3"/>
      <text x="${W - padR - 4}" y="${(fogY - 3).toFixed(1)}" text-anchor="end" font-size="9" font-weight="700" fill="#b45309" font-family="DM Sans, sans-serif">Fog / limited visibility (&lt; ${fmtVis(2000)})</text>
    `;

    const area = makeAreaFill(visVals, xFor, yFor, padT + plotH, "#0284c7", 0.12);
    const line = makePolyline(visVals, xFor, yFor, "#0284c7", { strokeWidth: 2.2 });

    return {
      chartId: "visibility",
      title: "Visibility",
      sub: "Hourly horizontal visibility (HRRR / GFS) with < 2 km fog / whiteout zone shaded amber",
      svg: `
        <svg viewBox="0 0 ${W} ${H}" data-wx-chart="visibility" data-pad-l="${padL}" data-pad-r="${padR}" data-w="${W}" data-count="${count}">
          ${bg}
          ${yGrid}
          ${fogZone}
          ${area}
          ${line}
          <line class="wx-crosshair hidden" x1="0" y1="${padT}" x2="0" y2="${padT + plotH}" stroke="#0f1d2e" stroke-width="1.2" stroke-dasharray="3 2"/>
          ${xLabels}
        </svg>
      `,
    };
  }

  function buildWindChart(sliced) {
    const W = 760, H = 200, padL = 58, padR = 14, padT = 14, padB = 26;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const { count, times, getSeries, active } = sliced;

    const allVals = [30];
    const windData = active
      .map((m) => {
        const spd = getSeries("wind_speed_10m", m.id);
        const gst = getSeries("wind_gusts_10m", m.id);
        const dir = getSeries("wind_direction_10m", m.id);
        if (spd) spd.forEach((v) => v != null && allVals.push(v));
        if (gst) gst.forEach((v) => v != null && allVals.push(v));
        return spd ? { m, spd, gst, dir } : null;
      })
      .filter(Boolean);

    const maxV = Math.ceil(Math.max(...allVals) / 10) * 10;
    const xFor = (i) => padL + ((i + 0.5) / count) * plotW;
    const yFor = (v) => padT + ((maxV - v) / maxV) * plotH;

    const { bg, xLabels } = buildDayNightBackdrop(times, padL, padT, plotW, plotH);

    let yGrid = "";
    const step = maxV <= 40 ? 10 : 20;
    for (let v = 0; v <= maxV; v += step) {
      const y = yFor(v);
      yGrid += `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="#e2e8f0" stroke-width="1"/>`;
      yGrid += `<text x="${padL - 6}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="10.5" fill="#64748b" font-family="JetBrains Mono, monospace">${fmtWind(v)}</text>`;
    }

    const paths = windData
      .map(({ m, spd, gst }) => {
        let s = makePolyline(spd, xFor, yFor, m.color, { strokeWidth: 2.1 });
        if (gst) s += makePolyline(gst, xFor, yFor, m.color, { strokeWidth: 1.3, dash: "4 3", opacity: 0.7 });
        return s;
      })
      .join("");

    // Directional arrows along primary model wind curve
    let arrows = "";
    const primary = windData[0];
    if (primary?.dir) {
      const every = count <= 48 ? 3 : count <= 96 ? 4 : 6;
      for (let i = 0; i < count; i += every) {
        const s = primary.spd[i];
        const d = primary.dir[i];
        if (s == null || d == null) continue;
        const cx = xFor(i);
        const cy = yFor(s);
        // Meteorological wind direction is "from"; rotate arrow to show flow direction (+180deg)
        const rot = (d + 180) % 360;
        arrows += `<g transform="translate(${cx.toFixed(1)},${cy.toFixed(1)}) rotate(${rot})"><path d="M0,-6 L3,2 L0,0 L-3,2 Z" fill="#0f1d2e" opacity="0.78"/></g>`;
      }
    }

    return {
      chartId: "wind",
      title: "Wind Speed & Surface Gusts",
      sub: "Solid: sustained wind · Dashed: surface gusts · Arrows show wind flow direction",
      svg: `
        <svg viewBox="0 0 ${W} ${H}" data-wx-chart="wind" data-pad-l="${padL}" data-pad-r="${padR}" data-w="${W}" data-count="${count}">
          ${bg}
          ${yGrid}
          ${paths}
          ${arrows}
          <line class="wx-crosshair hidden" x1="0" y1="${padT}" x2="0" y2="${padT + plotH}" stroke="#0f1d2e" stroke-width="1.2" stroke-dasharray="3 2"/>
          ${xLabels}
        </svg>
      `,
    };
  }

  function buildMiniMetricChart(sliced, metric, chartId, title, sub, yCfg) {
    const W = 450, H = 155, padL = 44, padR = 10, padT = 12, padB = 22;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const { count, times, getSeries, active } = sliced;

    const linesData = active
      .map((m) => ({ m, vals: getSeries(metric, m.id) }))
      .filter((x) => x.vals);
    const allVals = linesData.flatMap((x) => x.vals.filter((v) => v != null));
    const minV = yCfg.min != null ? yCfg.min : Math.floor(Math.min(...allVals) - 2);
    const maxV = yCfg.max != null ? yCfg.max : Math.ceil(Math.max(...allVals) + 2);
    const range = maxV - minV || 1;
    const xFor = (i) => padL + ((i + 0.5) / count) * plotW;
    const yFor = (v) => padT + ((maxV - v) / range) * plotH;

    const { bg, xLabels } = buildDayNightBackdrop(times, padL, padT, plotW, plotH);

    let yGrid = "";
    for (let s = 0; s <= 3; s++) {
      const v = minV + ((maxV - minV) * (3 - s)) / 3;
      const y = yFor(v);
      yGrid += `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="#e2e8f0" stroke-width="1"/>`;
      yGrid += `<text x="${padL - 5}" y="${(y + 3).toFixed(1)}" text-anchor="end" font-size="9" fill="#64748b" font-family="JetBrains Mono, monospace">${Math.round(v)}${yCfg.suffix}</text>`;
    }

    const paths = linesData
      .map(({ m, vals }) => makePolyline(vals, xFor, yFor, m.color, { strokeWidth: 1.9 }))
      .join("");

    return {
      chartId,
      title,
      sub,
      svg: `
        <svg viewBox="0 0 ${W} ${H}" data-wx-chart="${chartId}" data-pad-l="${padL}" data-pad-r="${padR}" data-w="${W}" data-count="${count}">
          ${bg}
          ${yGrid}
          ${paths}
          <line class="wx-crosshair hidden" x1="0" y1="${padT}" x2="0" y2="${padT + plotH}" stroke="#0f1d2e" stroke-width="1.2" stroke-dasharray="3 2"/>
          ${xLabels}
        </svg>
      `,
    };
  }

  function buildThreeHourTable(sliced) {
    const { count, times, getSeries, active } = sliced;
    const refModel = active[0]?.id || "gfs_seamless";
    const temp = getSeries("temperature_2m", refModel) || [];
    const fz = getSeries("freezing_level_height", "gfs_seamless") || getSeries("freezing_level_height", "icon_seamless") || [];
    const snow = getSeries("snowfall", refModel) || [];
    const rain = getSeries("rain", refModel) || [];
    const lowC = getSeries("cloud_cover_low", refModel) || [];
    const totC = getSeries("cloud_cover", refModel) || [];
    const vis = getSeries("visibility", "gfs_seamless") || [];
    const spd = getSeries("wind_speed_10m", refModel) || [];
    const gst = getSeries("wind_gusts_10m", refModel) || [];
    const dir = getSeries("wind_direction_10m", refModel) || [];

    let lastDate = "";
    const rows = [];
    for (let i = 0; i < count; i += 3) {
      const dateStr = times[i].split("T")[0];
      const isNewDay = dateStr !== lastDate;
      lastDate = dateStr;

      // Sum 3-hour snow & rain bucket
      let s3 = 0, r3 = 0;
      for (let k = i; k < Math.min(i + 3, count); k++) {
        s3 += snow[k] || 0;
        r3 += rain[k] || 0;
      }
      const visM = vis[i];
      const isFog = visM != null && visM < 2000;

      rows.push(`
        <tr class="${isNewDay ? "is-day-start" : ""} ${isFog ? "is-fog-row" : ""}">
          <td class="mono">${esc(fmtHourStamp(times[i]))}</td>
          <td class="mono">${fmtTemp(temp[i])}</td>
          <td class="mono">${fmtElev(fz[i])}</td>
          <td class="mono ${s3 >= 0.3 ? "snow-cell" : ""}">${s3 >= 0.1 ? fmtSnow(s3, 1) : "—"}</td>
          <td class="mono">${r3 >= 0.1 ? fmtRain(r3, 1) : "—"}</td>
          <td class="mono">${lowC[i] != null ? `${Math.round(lowC[i])}%` : "—"} / ${totC[i] != null ? `${Math.round(totC[i])}%` : "—"}</td>
          <td class="mono vis-cell">${fmtVis(visM)}</td>
          <td class="mono">${windDir(dir[i])} ${fmtWind(spd[i])} ${gst[i] != null ? `(G${Math.round(state.unit === "imperial" ? gst[i] * 0.621371 : gst[i])})` : ""}</td>
        </tr>
      `);
    }

    const refLabel = MODELS.find((m) => m.id === refModel)?.label || refModel;
    return `
      <section class="wx-chart-panel">
        <div class="wx-chart-header">
          <div class="wx-chart-title-wrap">
            <h2>3-Hour Detailed Forecast Table</h2>
            <span class="wx-chart-sub">Primary model: ${esc(refLabel)} (Freezing level &amp; visibility from HRRR/GFS) · 3-hour precip sums</span>
          </div>
        </div>
        <div class="wx-table-wrap">
          <table class="wx-table">
            <thead>
              <tr>
                <th>Time (PT)</th>
                <th>Temp</th>
                <th>Freezing Lvl</th>
                <th>3h Snow</th>
                <th>3h Rain</th>
                <th>Low / Total Cloud</th>
                <th>Visibility</th>
                <th>Wind (Gust)</th>
              </tr>
            </thead>
            <tbody>${rows.join("")}</tbody>
          </table>
        </div>
      </section>
    `;
  }

  /* ============ SYNCHRONIZED CROSSHAIR HOVER ============ */
  function updateHoverReadouts(idx) {
    const dataset = state.cache.get(state.locId);
    if (!dataset) return;
    const sliced = getSliced(dataset);
    const { count, times, getSeries, active } = sliced;

    document.querySelectorAll("svg[data-wx-chart]").forEach((svg) => {
      const line = svg.querySelector(".wx-crosshair");
      if (!line) return;
      if (idx == null || idx < 0 || idx >= count) {
        line.classList.add("hidden");
        return;
      }
      const padL = Number(svg.dataset.padL);
      const padR = Number(svg.dataset.padR);
      const w = Number(svg.dataset.w);
      const x = padL + ((idx + 0.5) / count) * (w - padL - padR);
      line.setAttribute("x1", x.toFixed(1));
      line.setAttribute("x2", x.toFixed(1));
      line.classList.remove("hidden");
    });

    const setReadout = (id, html) => {
      const el = document.getElementById(`readout-${id}`);
      if (el) el.innerHTML = html;
    };

    if (idx == null || idx < 0 || idx >= count) {
      setReadout("temp", "Hover or tap chart to inspect");
      setReadout("freezing", "Hover or tap chart to inspect");
      setReadout("precip", "Hover or tap chart to inspect");
      setReadout("cloud", "Hover or tap chart to inspect");
      setReadout("visibility", "Hover or tap chart to inspect");
      setReadout("wind", "Hover or tap chart to inspect");
      setReadout("humidity", "Hover to inspect");
      setReadout("pressure", "Hover to inspect");
      return;
    }

    const stamp = `<strong>${esc(fmtHourStamp(times[idx]))}</strong>`;

    const modelJoin = (metric, fmtFn) =>
      active
        .map((m) => {
          const v = getSeries(metric, m.id)?.[idx];
          return v != null
            ? `<span style="color:${m.color};font-weight:700">${m.label.split(" ")[0]}: ${fmtFn(v)}</span>`
            : null;
        })
        .filter(Boolean)
        .join(" · ");

    setReadout("temp", `${stamp} ${modelJoin("temperature_2m", fmtTemp)}`);
    const fzStr =
      modelJoin("freezing_level_height", fmtElev) ||
      `HRRR/GFS: ${fmtElev(getSeries("freezing_level_height", "gfs_seamless")?.[idx])}`;
    setReadout("freezing", `${stamp} ${fzStr}`);

    const pMetric = state.precipMode === "rain" ? "rain" : "snowfall";
    const pFmt = state.precipMode === "rain" ? fmtRain : fmtSnow;
    setReadout("precip", `${stamp} ${modelJoin(pMetric, (v) => `${pFmt(v, 1)}/h`)}`);

    const refId = active[0]?.id || "gfs_seamless";
    const cTot = getSeries("cloud_cover", refId)?.[idx];
    const cHi = getSeries("cloud_cover_high", refId)?.[idx];
    const cMid = getSeries("cloud_cover_mid", refId)?.[idx];
    const cLow = getSeries("cloud_cover_low", refId)?.[idx];
    setReadout(
      "cloud",
      `${stamp} <span>Total ${cTot ?? "—"}% · High ${cHi ?? "—"}% · Mid ${cMid ?? "—"}% · <strong>Low ${cLow ?? "—"}%</strong></span>`
    );

    const visV = getSeries("visibility", "gfs_seamless")?.[idx];
    setReadout("visibility", `${stamp} <strong>${fmtVis(visV)}</strong>`);

    const wStr = active
      .map((m) => {
        const s = getSeries("wind_speed_10m", m.id)?.[idx];
        const g = getSeries("wind_gusts_10m", m.id)?.[idx];
        const d = getSeries("wind_direction_10m", m.id)?.[idx];
        return s != null
          ? `<span style="color:${m.color};font-weight:700">${m.label.split(" ")[0]}: ${windDir(d)} ${fmtWind(s)}${g != null ? ` (G${Math.round(state.unit === "imperial" ? g * 0.621371 : g)})` : ""}</span>`
          : null;
      })
      .filter(Boolean)
      .join(" · ");
    setReadout("wind", `${stamp} ${wStr}`);

    setReadout("humidity", `${stamp} ${modelJoin("relative_humidity_2m", (v) => `${Math.round(v)}%`)}`);
    setReadout("pressure", `${stamp} ${modelJoin("surface_pressure", (v) => `${Math.round(v)} hPa`)}`);
  }

  function bindChartHover() {
    const stack = document.getElementById("wx-charts-stack");
    const handlePointer = (e) => {
      const svg = e.target.closest("svg[data-wx-chart]");
      if (!svg) return;
      const rect = svg.getBoundingClientRect();
      const w = Number(svg.dataset.w);
      const padL = Number(svg.dataset.padL);
      const padR = Number(svg.dataset.padR);
      const count = Number(svg.dataset.count);
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const svgX = ((clientX - rect.left) / rect.width) * w;
      const frac = (svgX - padL) / (w - padL - padR);
      const idx = Math.max(0, Math.min(count - 1, Math.floor(frac * count)));
      if (idx !== state.hoverIdx) {
        state.hoverIdx = idx;
        updateHoverReadouts(idx);
      }
    };
    stack.onmousemove = handlePointer;
    stack.ontouchstart = handlePointer;
    stack.ontouchmove = handlePointer;
    stack.onmouseleave = () => {
      state.hoverIdx = null;
      updateHoverReadouts(null);
    };
  }

  /* ============ PAGE RENDERING ============ */
  function renderControls() {
    const loc = currentLoc();
    document.getElementById("loc-selector").innerHTML = LOCATIONS.map(
      (l) =>
        `<button type="button" class="chip ${l.id === state.locId ? "active" : ""}" data-loc="${l.id}">${esc(l.shortName)}</button>`
    ).join("");

    document.getElementById("model-selector").innerHTML = MODELS.map(
      (m) => `
      <button type="button" class="model-chip ${state.activeModels.has(m.id) ? "active" : ""}" data-model="${m.id}" style="--model-color:${m.color}">
        <span class="model-dot"></span>
        <span>${esc(m.label)}</span>
      </button>
    `
    ).join("");

    document.getElementById("loc-coords").textContent =
      `${loc.lat.toFixed(4)}° N, ${Math.abs(loc.lon).toFixed(4)}° W · ${fmtElev(loc.elevM)}`;

    const pill = document.getElementById("pill-weather");
    pill.innerHTML =
      state.status === "live"
        ? `<span class="dot dot-live"></span><span>Open-Meteo Live</span>`
        : state.status === "error"
        ? `<span class="dot dot-error"></span><span>Open-Meteo Offline</span>`
        : `<span class="dot dot-loading"></span><span>Open-Meteo…</span>`;

    document.getElementById("footer-updated").textContent = state.fetchedAt
      ? `Updated: ${formatLocalClock(state.fetchedAt)}`
      : "Fetching multi-model forecast…";
  }

  function renderPanelShell(chart) {
    return `
      <section class="wx-chart-panel">
        <div class="wx-chart-header">
          <div class="wx-chart-title-wrap">
            <h2>${chart.title}</h2>
            <span class="wx-chart-sub">${chart.sub}</span>
          </div>
          <div class="wx-chart-right">
            ${chart.controls || ""}
            <div class="wx-hover-readout mono" id="readout-${chart.chartId}">Hover or tap chart to inspect</div>
          </div>
        </div>
        ${chart.customBody ? chart.customBody : `<div class="wx-svg-wrap">${chart.svg}</div>`}
      </section>
    `;
  }

  function renderAll() {
    renderControls();
    const dataset = state.cache.get(state.locId);
    const strip = document.getElementById("wx-summary-strip");
    const stack = document.getElementById("wx-charts-stack");

    if (!dataset) {
      strip.innerHTML = "";
      stack.innerHTML = `<div class="loading-note">${
        state.status === "error"
          ? "Could not load Open-Meteo data. Click Refresh to retry."
          : "Loading multi-model forecast from Open-Meteo…"
      }</div>`;
      return;
    }

    const loc = currentLoc();
    const sliced = getSliced(dataset);
    const refId = sliced.active[0]?.id || "gfs_seamless";
    const tempNow = sliced.getSeries("temperature_2m", refId)?.[0];
    const feelsNow = sliced.getSeries("apparent_temperature", refId)?.[0];
    const fzNow =
      sliced.getSeries("freezing_level_height", "gfs_seamless")?.[0] ??
      sliced.getSeries("freezing_level_height", "icon_seamless")?.[0];
    const visNow = sliced.getSeries("visibility", "gfs_seamless")?.[0];
    const lowCloudNow = sliced.getSeries("cloud_cover_low", refId)?.[0];
    const totCloudNow = sliced.getSeries("cloud_cover", refId)?.[0];
    const spdNow = sliced.getSeries("wind_speed_10m", refId)?.[0];
    const gstNow = sliced.getSeries("wind_gusts_10m", refId)?.[0];
    const dirNow = sliced.getSeries("wind_direction_10m", refId)?.[0];
    const snowTotal = (sliced.getSeries("snowfall", refId) || []).reduce(
      (s, v) => s + (v || 0),
      0
    );

    strip.innerHTML = `
      <div class="wx-kpi">
        <div class="wx-kpi-label">Now (${esc(loc.name)})</div>
        <div class="wx-kpi-val mono">${fmtTemp(tempNow)}</div>
        <div class="wx-kpi-sub mono">Feels like ${fmtTemp(feelsNow)}</div>
      </div>
      <div class="wx-kpi">
        <div class="wx-kpi-label">Freezing Level</div>
        <div class="wx-kpi-val mono">${fmtElev(fzNow)}</div>
        <div class="wx-kpi-sub">Mountain: ${fmtElev(loc.elevM)}</div>
      </div>
      <div class="wx-kpi">
        <div class="wx-kpi-label">${state.days}-Day Snow</div>
        <div class="wx-kpi-val mono" style="color:var(--accent-deep)">${fmtSnow(snowTotal, 1)}</div>
        <div class="wx-kpi-sub">${esc(MODELS.find((m) => m.id === refId)?.label || refId)}</div>
      </div>
      <div class="wx-kpi">
        <div class="wx-kpi-label">Visibility</div>
        <div class="wx-kpi-val mono">${fmtVis(visNow)}</div>
        <div class="wx-kpi-sub">${visNow != null && visNow < 2000 ? "Fog / whiteout risk" : "HRRR / GFS"}</div>
      </div>
      <div class="wx-kpi">
        <div class="wx-kpi-label">Low / Total Cloud</div>
        <div class="wx-kpi-val mono">${lowCloudNow != null ? `${Math.round(lowCloudNow)}%` : "—"} / ${totCloudNow != null ? `${Math.round(totCloudNow)}%` : "—"}</div>
        <div class="wx-kpi-sub">Low (&lt;3 km) is slope fog</div>
      </div>
      <div class="wx-kpi">
        <div class="wx-kpi-label">Wind &amp; Gusts</div>
        <div class="wx-kpi-val mono">${windDir(dirNow)} ${fmtWind(spdNow)}</div>
        <div class="wx-kpi-sub mono">Gusts ${fmtWind(gstNow)}</div>
      </div>
    `;

    const cTemp = buildTempChart(sliced, loc);
    const cFz = buildFreezingLevelChart(sliced, loc);
    const cPrecip = buildPrecipChart(sliced);
    const cCloud = buildCloudCoverBands(sliced);
    const cVis = buildVisibilityChart(sliced);
    const cWind = buildWindChart(sliced);
    const cHum = buildMiniMetricChart(
      sliced,
      "relative_humidity_2m",
      "humidity",
      "Relative Humidity",
      "Near 95–100% signals fog / icing at mountain elevation",
      { min: 0, max: 100, suffix: "%" }
    );
    const cPres = buildMiniMetricChart(
      sliced,
      "surface_pressure",
      "pressure",
      "Surface Pressure (hPa)",
      "Falling pressure tracks incoming Pacific storms",
      { min: null, max: null, suffix: "" }
    );

    stack.innerHTML = `
      ${renderPanelShell(cTemp)}
      ${renderPanelShell(cFz)}
      ${renderPanelShell(cPrecip)}
      ${renderPanelShell(cCloud)}
      ${renderPanelShell(cVis)}
      ${renderPanelShell(cWind)}
      <div class="wx-two-col">
        ${renderPanelShell(cHum)}
        ${renderPanelShell(cPres)}
      </div>
      ${buildThreeHourTable(sliced)}
    `;

    bindChartHover();
  }

  /* ============ EVENTS & BOOT ============ */
  function bindEvents() {
    document.querySelectorAll("[data-unit]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (btn.dataset.unit === state.unit) return;
        state.unit = btn.dataset.unit;
        document
          .querySelectorAll("[data-unit]")
          .forEach((b) => b.classList.toggle("active", b.dataset.unit === state.unit));
        renderAll();
      });
    });

    document.querySelectorAll("[data-days]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const d = Number(btn.dataset.days);
        if (d === state.days) return;
        state.days = d;
        document
          .querySelectorAll("[data-days]")
          .forEach((b) => b.classList.toggle("active", Number(b.dataset.days) === d));
        renderAll();
      });
    });

    document.addEventListener("click", (e) => {
      const locBtn = e.target.closest("[data-loc]");
      if (locBtn) {
        const id = locBtn.dataset.loc;
        if (id !== state.locId) {
          state.locId = id;
          const u = new URL(location.href);
          u.searchParams.set("loc", id);
          history.replaceState(null, "", u);
          loadAndRender(false);
        }
        return;
      }

      const modBtn = e.target.closest("[data-model]");
      if (modBtn) {
        const id = modBtn.dataset.model;
        if (state.activeModels.has(id)) {
          if (state.activeModels.size > 1) state.activeModels.delete(id);
        } else {
          state.activeModels.add(id);
        }
        renderAll();
        return;
      }

      const pBtn = e.target.closest("[data-precip]");
      if (pBtn) {
        state.precipMode = pBtn.dataset.precip;
        renderAll();
      }
    });

    document.getElementById("btn-refresh").addEventListener("click", () => loadAndRender(true));
  }

  async function loadAndRender(force = false) {
    const btn = document.getElementById("btn-refresh");
    btn.classList.add("spinning");
    btn.disabled = true;
    state.status = "loading";
    renderControls();

    try {
      await fetchLocationWeather(currentLoc(), force);
    } catch (err) {
      console.warn("Open-Meteo weather error:", err);
      state.status = "error";
    }

    renderAll();
    btn.classList.remove("spinning");
    btn.disabled = false;
  }

  bindEvents();
  loadAndRender(false);
})();
