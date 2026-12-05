// Build data/*.csv from archive/socx-aggregates.csv (OECD SDMX-CSV with labels).
//   node scripts/build.mjs        (no dependencies; Node 18+)
//
// One row per country and year: public social expenditure as a percentage of GDP in total and by the nine OECD
// social policy areas, plus total public plus mandatory private, mandatory private and voluntary private
// totals. Values are OECD's, rounded to three decimals. The OECD aggregate goes to data/oecd-average.csv so that
// every row in the country file is a country; data/latest.csv has each country's latest year with a public total.
// The build stops if a dimension takes an unexpected value, a key is duplicated, a value is out of range, or
// the nine areas differ from the public total by more than 0.5 points anywhere in the country file.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const fail = (m) => { console.error(`build: ${m}`); process.exit(1); };

function parseCSV(text) {
  const rows = []; let row = [], field = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { field += '"'; i++; } else if (c === '"') q = false; else field += c; }
    else if (c === '"') q = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n") { row.push(field.replace(/\r$/, "")); rows.push(row); row = []; field = ""; }
    else field += c;
  }
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  return rows;
}

const [header, ...body] = parseCSV(readFileSync(join(ROOT, "archive", "socx-aggregates.csv"), "utf8"));
const col = (n) => { const i = header.indexOf(n); if (i < 0) fail(`missing column ${n}`); return i; };
const C = Object.fromEntries(["STRUCTURE_ID", "REF_AREA", "FREQ", "MEASURE", "UNIT_MEASURE", "EXPEND_SOURCE", "SPENDING_TYPE", "PROGRAMME_TYPE", "PRICE_BASE", "TIME_PERIOD", "OBS_VALUE", "UNIT_MULT"].map((n) => [n, col(n)]));
if (header[C.REF_AREA + 1] !== "Reference area") fail("unexpected label column for REF_AREA");
const expect = { STRUCTURE_ID: "OECD.ELS.SPD:DSD_SOCX_AGG@DF_SOCX_AGG(1.0)", FREQ: "A", MEASURE: "SOCX", UNIT_MEASURE: "PT_B1GQ", SPENDING_TYPE: "_T", PRICE_BASE: "_Z", UNIT_MULT: "0" };
// [expenditure source, programme type] -> column
const MAP = {
  "ES10|_T": "total_public", "ES10|TP11": "old_age", "ES10|TP21": "survivors", "ES10|TP31": "incapacity", "ES10|TP41": "health",
  "ES10|TP51": "family", "ES10|TP60": "active_labour_market", "ES10|TP71": "unemployment", "ES10|TP82": "housing", "ES10|TP91": "other",
  "ES10_20|_T": "total_public_and_mandatory_private", "ES20|_T": "mandatory_private", "ES30|_T": "voluntary_private",
};
const FIELDS = Object.values(MAP);
const AREAS = ["old_age", "survivors", "incapacity", "health", "family", "active_labour_market", "unemployment", "housing", "other"];
const AGG = new Set(["OECD"]);

const names = new Map(), cells = new Map();
for (const r of body) {
  if (r.length < header.length) continue;
  for (const [k, v] of Object.entries(expect)) if (r[C[k]] !== v) fail(`${k}=${r[C[k]]}, expected ${v}`);
  const area = r[C.REF_AREA], year = r[C.TIME_PERIOD], f = MAP[`${r[C.EXPEND_SOURCE]}|${r[C.PROGRAMME_TYPE]}`];
  if (!f) { // the key is a cross product: the policy areas exist for public spending only; others are not used
    if (r[C.EXPEND_SOURCE] !== "ES10" && r[C.PROGRAMME_TYPE] !== "_T") continue;
    fail(`unexpected source/programme ${r[C.EXPEND_SOURCE]}|${r[C.PROGRAMME_TYPE]}`);
  }
  if (!AGG.has(area) && !/^[A-Z]{3}$/.test(area)) fail(`unexpected area ${area}`);
  if (!/^(19|20)\d\d$/.test(year)) fail(`bad year ${year}`);
  names.set(area, r[C.REF_AREA + 1]);
  if (r[C.OBS_VALUE] === "") continue; // OECD lists the cell but gives no value
  const v = Number(r[C.OBS_VALUE]);
  if (!(v >= 0 && v < 60)) fail(`value out of range ${area} ${year} ${f}: ${r[C.OBS_VALUE]}`);
  const key = `${area}|${year}`;
  if (!cells.has(key)) cells.set(key, {});
  if (f in cells.get(key)) fail(`duplicate ${f} ${key}`);
  cells.get(key)[f] = Math.round(v * 1000) / 1000;
}

// Areas must add up to the public total (OECD rounds each; "other" etc. can be missing for the newest years)
let worst = 0;
for (const [key, c] of cells) {
  const [area] = key.split("|");
  if (AGG.has(area)) continue;
  if (c.total_public === undefined || AREAS.some((a) => c[a] === undefined)) continue;
  const gap = Math.abs(AREAS.reduce((s, a) => s + c[a], 0) - c.total_public);
  worst = Math.max(worst, gap);
  if (gap > 0.5) fail(`areas do not add up to total for ${key}: gap ${gap.toFixed(3)}`);
}
console.log(`largest gap between the nine areas and the public total: ${worst.toFixed(3)}`);

const fmt = (v) => (v === undefined ? "" : String(v));
const q = (s) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
const rows = [...cells].map(([key, c]) => { const [area, year] = key.split("|"); return { area, year: +year, c }; })
  .sort((a, b) => (a.area < b.area ? -1 : a.area > b.area ? 1 : a.year - b.year));
const head = [...FIELDS];
const line = (r) => [r.area, q(names.get(r.area)), r.year, ...head.map((f) => fmt(r.c[f]))].join(",");
const countries = rows.filter((r) => !AGG.has(r.area));
const oecd = rows.filter((r) => r.area === "OECD");
writeFileSync(join(ROOT, "data", "social-spending-by-country.csv"), ["country_code,country,year," + head.join(","), ...countries.map(line)].join("\n") + "\n");
writeFileSync(join(ROOT, "data", "oecd-average.csv"), ["country_code,country,year," + head.join(","), ...oecd.map(line)].join("\n") + "\n");
const latest = new Map();
for (const r of countries) if (r.c.total_public !== undefined) latest.set(r.area, r);
writeFileSync(join(ROOT, "data", "latest.csv"), ["country_code,country,year," + head.join(","), ...[...latest.values()].map(line)].join("\n") + "\n");
console.log(`countries: ${new Set(countries.map((r) => r.area)).size}, country-years: ${countries.length}, OECD rows: ${oecd.length}, latest: ${latest.size}`);
