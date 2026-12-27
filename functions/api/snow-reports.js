/**
 * Cloudflare Pages Function: GET /api/snow-reports
 * Fetches live snow reports directly from Cypress Mountain, Grouse Mountain,
 * and Mt Seymour at the Cloudflare edge with 5-minute caching.
 *
 * Deployed automatically when hosting via Cloudflare Pages Git integration
 * or `wrangler pages deploy`.
 */

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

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

function stripHtml(html) {
  return String(html || "")
    .replace(/<br\s*\/?>/gi, " ")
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
    .replace(/\s+/g, " ")
    .trim();
}

function formatVancouverTime(isoStr) {
  try {
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return isoStr;
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Vancouver",
      weekday: "short",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(d);
  } catch {
    return isoStr;
  }
}

async function fetchText(url) {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, Accept: "text/html,application/json,*/*" },
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.text();
}

function cleanCypressNordicAnnouncement(comments) {
  const names = [
    "Nordic Area Update",
    "Cross Country Skiing",
    "Snowshoeing",
    "Tubing and Sliding",
  ];
  const sections = [];
  for (const target of names) {
    const item = (comments || []).find(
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
  return sections.length ? sections.join("\n\n") : null;
}

function extractCypressNordic(data) {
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
          comment: t.comment ? stripHtml(t.comment) : null,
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

  return {
    id: "cypress-nordic",
    name: "Cypress Nordic",
    status: trailsOpen > 0 ? "Open" : "Closed",
    alpineStatus: data.operations?.resortStatus || null,
    reportedAt: data.updated ? formatVancouverTime(data.updated) : null,
    reportedIso: data.updated || null,
    sourceUrl: "https://www.cypressmountain.com/nordic-mountain-report",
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
    announcement: cleanCypressNordicAnnouncement(data.comments?.comment),
    _live: true,
  };
}

async function fetchCypress() {
  const url =
    "https://www.cypressmountain.com/api/reportpal?resortName=cy&useReportPal=true";
  const data = JSON.parse(await fetchText(url));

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
  const announcement = primaryComment
    ? cleanCypressAnnouncement(primaryComment.text)
    : null;

  const baseDepth = toNum(mid?.base?.centimeters) || toNum(base?.base?.centimeters);
  const nordicBase = toNum(nordic?.base?.centimeters);

  return {
    id: "cypress",
    name: "Cypress Mountain",
    status: data.operations?.resortStatus || "Check Resort",
    reportedAt: data.updated ? formatVancouverTime(data.updated) : null,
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
      primary: baseDepth,
      primaryLabel: "Mid-Mtn Base",
      secondary: nordicBase,
      secondaryLabel: nordicBase != null ? "Nordic Base" : null,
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
    announcement,
    nordic: extractCypressNordic(data),
    _live: true,
  };
}

async function fetchGrouse() {
  const url = "https://www.grousemountain.com/current_conditions";
  const html = await fetchText(url);

  const extractMetric = (label) => {
    const re = new RegExp(
      `<p>\\s*${label}\\s*</p>[\\s\\S]{0,160}?<h3[^>]*class=['"]metric['"][^>]*>([\\s\\S]*?)</h3>`,
      "i"
    );
    const m = html.match(re);
    return m ? toNum(stripHtml(m[1])) : null;
  };

  const tempMatch = html.match(
    /current-weather__content[\s\S]{0,200}?<h3[^>]*class=['"]metric['"][^>]*>([\s\S]*?)<\/h3>[\s\S]{0,250}?<p>([\s\S]*?)<\/p>/i
  );
  const visMatch = html.match(
    /<p>\s*([^<]+?)\s*<span[^>]*class=['"]report-label['"][^>]*>\s*Visibility/i
  );
  const timeMatch = html.match(
    /<p>\s*([^<]+?)\s*<span[^>]*class=['"]time report-label['"][^>]*>\s*Report/i
  );
  const alertMatch = html.match(
    /<h3>\s*Announcements\s*<\/h3>\s*<div[^>]*class=['"]conditions-alert__content['"][^>]*>([\s\S]*?)<\/div>\s*<\/div>/i
  );

  const lifts = [];
  const liftsSection = html.match(
    /id=['"]lifts['"][\s\S]*?<ul[^>]*class=['"]data-table['"][^>]*>([\s\S]*?)<\/ul>/i
  );
  if (liftsSection) {
    for (const li of liftsSection[1].matchAll(/<li>([\s\S]*?)<\/li>/gi)) {
      const spans = [...li[1].matchAll(/<span[^>]*>([\s\S]*?)<\/span>/gi)];
      if (spans.length >= 2) {
        const name = stripHtml(spans[0][1])
          .replace(/\s*High-Speed Quad Chair/i, " Quad")
          .replace(/\s*Quad Chair/i, " Quad");
        const statusSpanMatch = li[1].match(
          /<span[^>]*class=['"](open|closed|standby|hold)[^'"]*['"][^>]*>([\s\S]*?)<\/span>\s*$/i
        );
        const status = statusSpanMatch
          ? stripHtml(statusSpanMatch[2])
          : stripHtml(spans[spans.length - 1][1]);
        if (name) lifts.push({ name, status: status || "Unknown", hours: null });
      }
    }
  }

  let runsOpen = null;
  let runsTotal = null;
  const runsSection = html.match(
    /id=['"]runs['"][\s\S]*?<ul[^>]*class=['"]data-table['"][^>]*>([\s\S]*?)<\/ul>/i
  );
  if (runsSection) {
    const openCount = (runsSection[1].match(/class=['"]open['"]/gi) || []).length;
    const closedCount = (runsSection[1].match(/class=['"]closed['"]/gi) || []).length;
    const standbyCount = (runsSection[1].match(/class=['"]standby['"]/gi) || []).length;
    runsOpen = openCount;
    runsTotal = openCount + closedCount + standbyCount;
  }

  const liftsOpen = lifts.filter((l) => /^open$/i.test(l.status)).length;
  const skiHoursMatch = html.match(
    /Ski\/Snowboard[\s\S]{0,250}?<div[^>]*class=['"]details['"][^>]*>([\s\S]*?)<\/div>[\s\S]{0,250}?<span[^>]*class=['"]([^'"]+)['"]/i
  );
  const skiHours = skiHoursMatch ? stripHtml(skiHoursMatch[1]) : null;
  const status =
    liftsOpen > 0 || (skiHoursMatch && /open/i.test(skiHoursMatch[2]))
      ? "Open"
      : "Closed";

  return {
    id: "grouse",
    name: "Grouse Mountain",
    status,
    reportedAt: timeMatch ? `Today ${stripHtml(timeMatch[1])}` : null,
    reportedIso: null,
    sourceUrl: url,
    conditions: tempMatch ? stripHtml(tempMatch[2]) : null,
    visibility: visMatch ? stripHtml(visMatch[1]) : null,
    resortTempC: tempMatch ? toNum(stripHtml(tempMatch[1])) : null,
    snowfallCm: {
      overnight: extractMetric("Overnight"),
      hours12: extractMetric("12hrs"),
      hours24: extractMetric("24hrs"),
      hours48: extractMetric("48hrs"),
      days7: extractMetric("Seven Days"),
      season: extractMetric("Total This Season"),
    },
    snowDepthCm: {
      primary: extractMetric("Depth Peak"),
      primaryLabel: "Peak Depth",
      secondary: extractMetric("Depth Plateau"),
      secondaryLabel: "Plateau Depth",
    },
    secondarySnowNote: skiHours ? `Ski/Ride hours: ${skiHours}` : null,
    liftsOpen,
    liftsTotal: lifts.length,
    runsOpen,
    runsTotal,
    runsNote: null,
    lifts,
    announcement: alertMatch ? htmlToCleanText(alertMatch[1]) || null : null,
    _live: true,
  };
}

async function fetchSeymour() {
  const url = "https://mtseymour.ca/the-mountain/todays-conditions-hours";
  const html = await fetchText(url);

  const updatedMatch = html.match(/Last Updated:\s*([^<\n]+)/i);
  const circlePairs = [];
  for (const m of html.matchAll(
    /<li[^>]*class="[^"]*fade-in[^"]*"[^>]*>([\s\S]*?)<\/li>/gi
  )) {
    const valM = m[1].match(
      /class="[^"]*f-size-30 f-w-xbold value[^"]*"[^>]*>([\s\S]*?)<\/div>/i
    );
    const lblM = m[1].match(/class="[^"]*label[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
    if (lblM) {
      circlePairs.push({
        label: stripHtml(lblM[1]),
        value: valM ? stripHtml(valM[1]) : "",
      });
    }
  }

  const getCircle = (re) =>
    circlePairs.find((p) => re.test(p.label))?.value ?? null;
  const conditions =
    circlePairs.find(
      (p) =>
        p.value === "" &&
        !/temperature|runs|snowfall|summit|base|season/i.test(p.label)
    )?.label || null;
  const visMatch = html.match(/<th>\s*Visibility\s*<\/th>\s*<td>([\s\S]*?)<\/td>/i);

  const lifts = [];
  const liftsTable = html.match(
    /<caption[^>]*>\s*Lifts\s*<\/caption>([\s\S]*?)<\/table>/i
  );
  let totalRuns = 0;
  if (liftsTable) {
    for (const m of liftsTable[1].matchAll(
      /<tr[^>]*class="accordion-heading"[^>]*>[\s\S]*?<th>([\s\S]*?)(?:<button|<\/th>)[\s\S]*?<td[^>]*>([\s\S]*?)<\/td>/gi
    )) {
      const name = stripHtml(m[1]);
      const rawStatus = stripHtml(m[2]);
      const isClosed = /closed|standby|hold/i.test(rawStatus);
      lifts.push({
        name,
        status: isClosed ? rawStatus : "Open",
        hours: isClosed ? null : rawStatus,
      });
    }
    totalRuns = (liftsTable[1].match(/node--type-trail/gi) || []).length;
  }

  const dayRuns = toNum(getCircle(/Day Runs Open/i));
  const nightRuns = toNum(getCircle(/Night Runs Open/i));
  const liftsOpen = lifts.filter((l) => /^open$/i.test(l.status)).length;

  const noteMatch = html.match(
    /class="[^"]*field--name-body[^"]*"[^>]*>([\s\S]*?)<\/div>\s*<\/div>/i
  );

  return {
    id: "seymour",
    name: "Mt Seymour",
    status: liftsOpen > 0 ? "Open" : "Closed",
    reportedAt: updatedMatch ? stripHtml(updatedMatch[1]) : null,
    reportedIso: null,
    sourceUrl: url,
    conditions,
    visibility: visMatch ? stripHtml(visMatch[1]) : null,
    resortTempC: toNum(getCircle(/^Temperature$/i)),
    snowfallCm: {
      overnight: null,
      hours12: null,
      hours24: toNum(getCircle(/24hr Snowfall/i)),
      hours48: toNum(getCircle(/48hr Snowfall/i)),
      days7: toNum(getCircle(/7 Day Snowfall/i)),
      season: toNum(getCircle(/This Season/i)),
    },
    snowDepthCm: {
      primary: toNum(getCircle(/At The Summit/i)),
      primaryLabel: "Summit Depth",
      secondary: toNum(getCircle(/At The Base/i)),
      secondaryLabel: "Base Depth",
    },
    secondarySnowNote:
      nightRuns != null ? `Night runs open: ${nightRuns}` : null,
    liftsOpen,
    liftsTotal: lifts.length,
    runsOpen: dayRuns,
    runsTotal: totalRuns || null,
    runsNote: nightRuns != null ? `${nightRuns} night open` : null,
    lifts,
    announcement: noteMatch ? htmlToCleanText(noteMatch[1]) || null : null,
    _live: true,
  };
}

export async function onRequestGet(context) {
  const cache = typeof caches !== "undefined" ? caches.default : null;
  const cacheKey = cache
    ? new Request(new URL("/api/snow-reports", context.request.url).toString())
    : null;

  const bypassCache =
    new URL(context.request.url).searchParams.get("fresh") === "1";

  if (cache && cacheKey && !bypassCache) {
    const cached = await cache.match(cacheKey);
    if (cached) return cached;
  }

  const results = await Promise.allSettled([
    fetchCypress(),
    fetchGrouse(),
    fetchSeymour(),
  ]);

  const resorts = {};
  let nordic = null;
  const errors = [];
  for (const r of results) {
    if (r.status === "fulfilled") {
      if (r.value.id === "cypress" && r.value.nordic) {
        nordic = r.value.nordic;
        const { nordic: _omit, ...alpine } = r.value;
        resorts[alpine.id] = alpine;
      } else {
        resorts[r.value.id] = r.value;
      }
    } else {
      errors.push(String(r.reason));
    }
  }

  const body = JSON.stringify({
    fetchedAt: new Date().toISOString(),
    source: "cloudflare-edge",
    resorts,
    nordic,
    errors,
  });

  const response = new Response(body, {
    status: Object.keys(resorts).length ? 200 : 502,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=300, stale-while-revalidate=600",
    },
  });

  if (cache && cacheKey && Object.keys(resorts).length > 0 && context.waitUntil) {
    context.waitUntil(cache.put(cacheKey, response.clone()));
  }

  return response;
}
