// Download OECD Social Expenditure Database (SOCX) aggregates from the OECD Data Explorer SDMX API
// (https://sdmx.oecd.org/public/rest/, no key) into archive/.
//   node scripts/fetch.mjs        (no dependencies; Node 18+)
//
// Dataflow OECD.ELS.SPD:DSD_SOCX_AGG@DF_SOCX_AGG. Unfiltered it is about 1 GB, so the key asks only for:
// all areas, annual, measure SOCX, unit PT_B1GQ (percentage of GDP), expenditure source public (ES10), mandatory
// private (ES20), voluntary private (ES30) and public plus mandatory private (ES10_20), spending type total (_T),
// the total and the nine social policy areas (TP11 old age, TP21 survivors, TP31 incapacity, TP41 health, TP51
// family, TP60 active labour market programmes, TP71 unemployment, TP82 housing, TP91 other), price base _Z.
// Writes archive/socx-aggregates.csv, archive/socx-structure.xml and archive/sources.json.
// Every request carries an identified User-Agent with a project contact; no personal details.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ARCHIVE = join(dirname(fileURLToPath(import.meta.url)), "..", "archive");
const UA = "datahub-commons-refresh/1.0 (+https://github.com/datasets; hello@datahub.io)";
const API = "https://sdmx.oecd.org/public/rest";
const FLOW = "OECD.ELS.SPD,DSD_SOCX_AGG@DF_SOCX_AGG";
const KEY = ".A.SOCX.PT_B1GQ.ES10+ES20+ES30+ES10_20._T.TP11+TP21+TP31+TP41+TP51+TP60+TP71+TP82+TP91+_T._Z";
const sha = (b) => createHash("sha256").update(b).digest("hex");

// curl, not Node's fetch: OECD answers Node's HTTP/1.1 client with HTTP 500 on the larger files and to
// GitHub Actions runners (the same URL returns 200 to curl). It also rate-limits with 429 or 500, so
// space requests 15 s apart and retry with back-off. Pattern: datasets/plastic-waste-by-country.
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(url, accept) {
  await pause(15000);
  const args = ["-sS", "--fail", "--compressed", "-L", "-A", UA];
  if (accept) args.push("-H", `Accept: ${accept}`);
  for (let attempt = 1; ; attempt++) {
    try {
      return execFileSync("curl", [...args, url], { maxBuffer: 256 * 1024 * 1024 });
    } catch (e) {
      if (attempt >= 8) throw new Error(`${url}: ${String(e.stderr ?? e.message).trim()}`);
      await pause(30000 * attempt);
    }
  }
}
const files = [];
const save = (name, buf, url) => { writeFileSync(join(ARCHIVE, name), buf); files.push({ name, url, bytes: buf.length, sha256: sha(buf) }); };

const dataUrl = `${API}/data/${FLOW}/${KEY}?dimensionAtObservation=AllDimensions&format=csvfilewithlabels`;
const data = await get(dataUrl);
const text = data.toString("utf8");
if (!text.startsWith("STRUCTURE,")) throw new Error(`not SDMX-CSV: ${text.slice(0, 120)}`);
save("socx-aggregates.csv", data, dataUrl);
const structUrl = `${API}/dataflow/OECD.ELS.SPD/DSD_SOCX_AGG@DF_SOCX_AGG/latest?references=all`;
await new Promise((r) => setTimeout(r, 30000));
save("socx-structure.xml", await get(structUrl), structUrl);
console.log(`socx-aggregates.csv: ${text.trim().split("\n").length - 1} observations`);
writeFileSync(join(ARCHIVE, "sources.json"), JSON.stringify({ retrieved: new Date().toISOString().slice(0, 10), userAgent: UA, key: KEY, files }, null, 2) + "\n");
