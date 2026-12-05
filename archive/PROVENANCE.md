# Provenance

Retrieved 2026-12-05 by `scripts/fetch.mjs` from the OECD Data Explorer SDMX API (https://sdmx.oecd.org/public/rest/). No key is needed. Every request sends `User-Agent: datahub-commons-refresh/1.0 (+https://github.com/datasets; hello@datahub.io)`; no personal details. The producer is the OECD itself (Directorate for Employment, Labour and Social Affairs; Social Expenditure Database, SOCX); no republisher is used.

## What was fetched

| File | What | Query |
|---|---|---|
| `socx-aggregates.csv` | `OECD.ELS.SPD:DSD_SOCX_AGG@DF_SOCX_AGG` v1.0, "Social expenditure aggregates", SDMX-CSV with labels | key `.A.SOCX.PT_B1GQ.ES10+ES20+ES30+ES10_20._T.TP11+TP21+TP31+TP41+TP51+TP60+TP71+TP82+TP91+_T._Z`: all areas; annual; measure SOCX; unit percentage of GDP; expenditure source public, mandatory private, voluntary private, public plus mandatory private; spending type total; the total and nine policy areas; price base not applicable. 64,045 observations |
| `socx-structure.xml` | the same dataflow, structure with codelists (`references=all`) | |
| `oecd-terms-conditions.html` | OECD Terms & Conditions page, read in a browser on 2026-12-05 | https://www.oecd.org/en/about/terms-conditions.html (a scripted request gets HTTP 403 from a Cloudflare challenge, so the page was saved from a headless-browser session; same copy as in tax-revenue-by-country) |

`sources.json` records each URL, size, sha256 and retrieval date. The unfiltered dataflow is about 1 GB (3.05 million observations), so the key limits it. The dimension order (REF_AREA, FREQ, MEASURE, UNIT_MEASURE, EXPEND_SOURCE, SPENDING_TYPE, PROGRAMME_TYPE, PRICE_BASE) comes from the CSV header. The key is a cross product, so it also returns area rows for private sources. The extract retains area breakdowns for public spending only; area observations for other expenditure sources are deliberately omitted by the build.

## What the build does

`scripts/build.mjs` reads the code columns by name, pivots the public total, the nine areas and the three private totals into columns (one row per country and year, values rounded to three decimals), moves the OECD aggregate (code OECD) to `data/oecd-average.csv`, and writes `data/latest.csv` (each country's latest year with a public total). Observations OECD lists with no value stay blank. It stops if a dimension takes an unexpected value, a key is duplicated, a value is outside 0 to 60, or the nine areas differ from the public total by more than 0.5 points (country rows: the actual largest gap on 2026-12-05 was 0.002; the OECD aggregate row is exempt and reaches 0.57 in 1983).

## Terms

OECD Terms & Conditions, section 3 "Data": The Permitted Use passage of section 3 is quoted verbatim in the README. It permits use for any purpose, including commercial, with credit to the OECD, passed on to sub-licensees. It is not CC BY 4.0, so the package licence is the OECD terms, named as such. The dataflow's metadata contains no third-party restriction.
