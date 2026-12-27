#!/usr/bin/env node
/**
 * Fetches live snow reports directly from the 3 North Shore Vancouver ski resorts
 * (Cypress Mountain, Grouse Mountain, Mt Seymour) and writes:
 *   - data/snow-reports.json (for HTTP/HTTPS static hosting)
 *   - data/snow-reports.js   (for file:// fallback without CORS errors)
 *
 * Zero dependencies — requires Node 18+.
 */

import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");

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
    signal: AbortSignal.timeout(15000),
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
  };
}

async function fetchCypress() {
  const url =
    "https://www.cypressmountain.com/api/reportpal?resortName=cy&useReportPal=true";
  const raw = await fetchText(url);
  const data = JSON.parse(raw);

  const rw = data.currentConditions?.resortwide || {};
  const locs = data.currentConditions?.resortLocations?.location || [];
  const mid = locs.find((l) => /mid/i.test(l.name)) || locs[0] || {};
  const base = locs.find((l) => /base/i.test(l.name)) || {};
  const nordic = locs.find((l) => /nordic/i.test(l.name)) || {};

  // Prefer Mid Mountain alpine measurements; fall back to Cypress Base if null
  const pick = (field) =>
    toNum(mid?.[field]?.centimeters) ?? toNum(base?.[field]?.centimeters);

  const lifts = [];
  const areas = data.facilities?.areas?.area || [];
  for (const area of areas) {
    const areaLifts = area?.lifts?.lift || [];
    for (const l of areaLifts) {
      if (!l?.name) continue;
      const hours =
        l.openTime && l.closeTime ? `${l.openTime}–${l.closeTime}` : null;
      lifts.push({
        name: l.name,
        status: l.status || "Unknown",
        hours,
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
  const resortTempC = tempMatch ? toNum(stripHtml(tempMatch[1])) : null;
  const conditions = tempMatch ? stripHtml(tempMatch[2]) : null;

  const visMatch = html.match(
    /<p>\s*([^<]+?)\s*<span[^>]*class=['"]report-label['"][^>]*>\s*Visibility/i
  );
  const visibility = visMatch ? stripHtml(visMatch[1]) : null;

  const timeMatch = html.match(
    /<p>\s*([^<]+?)\s*<span[^>]*class=['"]time report-label['"][^>]*>\s*Report/i
  );
  const reportedAt = timeMatch ? `Today ${stripHtml(timeMatch[1])}` : null;

  const alertMatch = html.match(
    /<h3>\s*Announcements\s*<\/h3>\s*<div[^>]*class=['"]conditions-alert__content['"][^>]*>([\s\S]*?)<\/div>\s*<\/div>/i
  );
  const announcement = alertMatch
    ? htmlToCleanText(alertMatch[1]) || null
    : null;

  // Parse lifts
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

  // Parse runs open/total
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
    reportedAt,
    reportedIso: null,
    sourceUrl: url,
    conditions,
    visibility,
    resortTempC,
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
    announcement,
  };
}

async function fetchSeymour() {
  const url = "https://mtseymour.ca/the-mountain/todays-conditions-hours";
  const html = await fetchText(url);

  const updatedMatch = html.match(/Last Updated:\s*([^<\n]+)/i);
  const reportedAt = updatedMatch ? stripHtml(updatedMatch[1]) : null;

  // Extract circle-data cards: value + label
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

  const visMatch = html.match(
    /<th>\s*Visibility\s*<\/th>\s*<td>([\s\S]*?)<\/td>/i
  );
  const visibility = visMatch ? stripHtml(visMatch[1]) : null;

  // Parse lifts from Lifts table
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

  // Extract full operational / terrain condition note
  const noteMatch = html.match(
    /class="[^"]*field--name-body[^"]*"[^>]*>([\s\S]*?)<\/div>\s*<\/div>/i
  );
  const announcement = noteMatch
    ? htmlToCleanText(noteMatch[1]) || null
    : null;

  return {
    id: "seymour",
    name: "Mt Seymour",
    status: liftsOpen > 0 ? "Open" : "Closed",
    reportedAt,
    reportedIso: null,
    sourceUrl: url,
    conditions,
    visibility,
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
    announcement,
  };
}

async function main() {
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
        console.log(
          `✓ ${alpine.name}: 24h=${alpine.snowfallCm.hours24}cm, depth=${alpine.snowDepthCm.primary}cm, lifts=${alpine.liftsOpen}/${alpine.liftsTotal}, runs=${alpine.runsOpen}/${alpine.runsTotal}`
        );
        console.log(
          `✓ ${nordic.name}: base=${nordic.baseDepthCm}cm, trails=${nordic.trailsOpen}/${nordic.trailsTotal} open (${nordic.trailsTrackset} trackset)`
        );
      } else {
        resorts[r.value.id] = r.value;
        console.log(
          `✓ ${r.value.name}: 24h=${r.value.snowfallCm.hours24}cm, depth=${r.value.snowDepthCm.primary}cm, lifts=${r.value.liftsOpen}/${r.value.liftsTotal}, runs=${r.value.runsOpen}/${r.value.runsTotal}`
        );
      }
    } else {
      errors.push(String(r.reason));
      console.error("✗", r.reason);
    }
  }

  const payload = {
    fetchedAt: new Date().toISOString(),
    resorts,
    nordic,
    errors,
  };

  await mkdir(resolve(ROOT, "data"), { recursive: true });
  const jsonText = JSON.stringify(payload, null, 2) + "\n";
  await writeFile(resolve(ROOT, "data/snow-reports.json"), jsonText, "utf8");
  await writeFile(
    resolve(ROOT, "data/snow-reports.js"),
    `// Auto-generated fallback snapshot for static / file:// viewing\nwindow.__INITIAL_SNOW_REPORTS__ = ${jsonText}`,
    "utf8"
  );
  console.log("Wrote data/snow-reports.json and data/snow-reports.js");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
